import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/api-auth';
import Product from '@/lib/models/Product';
import Account from '@/lib/models/Account';
import ServicePricing from '@/lib/models/ServicePricing';
import ServiceOrder from '@/lib/models/ServiceOrder';
import Order from '@/lib/models/Order';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import mongoose from 'mongoose';
import { apiEngine } from '@/lib/integrations/engine';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import ExternalOrderLog from '@/lib/models/ExternalOrderLog';
import Provider from '@/lib/models/Provider';
import type { IProviderConfig } from '@/lib/integrations/types';
import { checkAndAlertLowBalance } from '@/lib/integrations/balance-checker';
import { acquireLock, releaseLock } from '@/lib/lock';
import { encrypt, decrypt } from '@/lib/encryption';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { logAction } from '@/lib/utils/logger';

const MAX_ORDER_QUANTITY = 1000;

export async function POST(request: NextRequest) {
  let userLockKey = '';
  let userLockOwner: string | null = null;

  try {
    const auth = await authenticateApiKey(request);
    if (auth.error || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { user } = auth;
    const userId = user._id.toString();

    const body = await request.json();
    const { itemId, type, quantity = 1, links, note } = body;

    if (!itemId || typeof itemId !== 'string' || !mongoose.Types.ObjectId.isValid(itemId) || !type) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid itemId / type' },
        { status: 400 }
      );
    }

    userLockKey = `lock:user:${userId}`;
    userLockOwner = await acquireLock(userLockKey, 5, 200);
    if (!userLockOwner) {
      return NextResponse.json(
        { success: false, error: 'Your request is being processed. Please do not submit multiple requests.' },
        { status: 409 }
      );
    }

    if (type === 'account') {
      const numericQuantity = typeof quantity === 'number' ? quantity : Number(String(quantity).trim());
      if (!Number.isInteger(numericQuantity) || numericQuantity < 1 || numericQuantity > MAX_ORDER_QUANTITY) {
        return NextResponse.json(
          { success: false, error: `Quantity must be an integer between 1 and ${MAX_ORDER_QUANTITY}` },
          { status: 400 }
        );
      }
      return await buyAccount(itemId, numericQuantity, userId);
    } else if (type === 'service') {
      return await buyService(itemId, links, note, userId);
    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid type. Must be account or service' },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('API v1 /orders/buy error:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  } finally {
    if (userLockOwner) {
      await releaseLock(userLockKey, userLockOwner);
    }
  }
}

async function buyAccount(productId: string, quantity: number, userId: string) {
  const productLockKey = `lock:product:${productId}`;
  let productLockOwner: string | null = null;

  try {
    productLockOwner = await acquireLock(productLockKey, 15, 100);
    if (!productLockOwner) {
      return NextResponse.json(
        { success: false, error: 'System is busy processing this product, please retry shortly.' },
        { status: 409 }
      );
    }

    const product = await Product.findById(productId);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    const totalPrice = product.price * quantity;

    const user = await User.findById(userId).lean<{ status?: string; balance: number }>();
    if (!user || user.status !== 'active') {
      return NextResponse.json({ success: false, error: 'User account is not active' }, { status: 403 });
    }
    if (user.balance < totalPrice) {
      return NextResponse.json({ success: false, error: 'Insufficient balance' }, { status: 400 });
    }

    // 1. Internal Inventory
    const potentialAccounts = await Account.find({ productId, status: 'available' }).limit(quantity);

    if (potentialAccounts.length >= quantity) {
      const potentialIds = potentialAccounts.map((acc) => acc._id);

      const lockResult = await Account.updateMany(
        { _id: { $in: potentialIds }, status: 'available' },
        { $set: { status: 'locked_temp', lockedBy: userId, lockedAt: new Date() } }
      );

      if (lockResult.modifiedCount >= quantity) {
        const updatedUser = await User.findOneAndUpdate(
          { _id: userId, status: 'active', balance: { $gte: totalPrice } },
          { $inc: { balance: -totalPrice, totalPurchased: quantity, totalSpent: totalPrice } },
          { new: true }
        );

        if (!updatedUser) {
          await Account.updateMany(
            { _id: { $in: potentialIds }, status: 'locked_temp', lockedBy: userId },
            { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
          );
          return NextResponse.json({ success: false, error: 'Insufficient balance' }, { status: 400 });
        }

        const balanceAfter = updatedUser.balance;
        const balanceBefore = balanceAfter + totalPrice;

        const accountsData = potentialAccounts.map((acc) => ({
          username: acc.username,
          password: acc.password,
          email: acc.email,
          emailPassword: acc.emailPassword,
          phone: acc.phone,
          raw: acc.raw,
        }));

        let order;
        try {
          order = await new Order({
            userId: new mongoose.Types.ObjectId(userId),
            productId: new mongoose.Types.ObjectId(productId),
            accountId: potentialIds[0],
            quantity,
            totalPrice,
            status: 'completed',
            paymentMethod: 'wallet',
            paymentStatus: 'paid',
            accounts: accountsData,
            source: 'internal',
            notes: 'API Purchase (Internal)',
          }).save();

          await Account.updateMany(
            { _id: { $in: potentialIds } },
            {
              $set: { status: 'sold', soldAt: new Date(), soldTo: new mongoose.Types.ObjectId(userId) },
              $unset: { lockedBy: '', lockedAt: '' },
            }
          );
        } catch (saveErr) {
          await User.findByIdAndUpdate(userId, {
            $inc: { balance: totalPrice, totalPurchased: -quantity, totalSpent: -totalPrice },
          });
          await Account.updateMany(
            { _id: { $in: potentialIds }, status: 'locked_temp', lockedBy: userId },
            { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
          );
          throw saveErr;
        }

        await Transaction.create({
          userId: new mongoose.Types.ObjectId(userId),
          type: 'purchase',
          amount: totalPrice,
          status: 'completed',
          method: 'wallet',
          description: `API v1 Purchase: ${quantity}x ${product.title}`,
          relatedOrderId: order._id,
          balanceBefore,
          balanceAfter,
        });

        const [newAvailableCount, totalAccountCount, hasActiveExternalMapping] = await Promise.all([
          Account.countDocuments({ productId, status: 'available' }),
          Account.countDocuments({ productId }),
          ProductProviderMapping.exists({ localProductId: productId, isActive: true }),
        ]);

        await Product.findByIdAndUpdate(productId, {
          availableCount: newAvailableCount,
          accountCount: totalAccountCount,
          status: newAvailableCount > 0 || hasActiveExternalMapping ? 'available' : 'soldout',
        });

        const decryptedAccounts = accountsData.map((acc) => ({
          ...acc,
          password: decrypt(acc.password),
          emailPassword: acc.emailPassword ? decrypt(acc.emailPassword) : undefined,
          raw: acc.raw ? decrypt(acc.raw) : undefined,
        }));

        return NextResponse.json({
          success: true,
          message: `Successfully purchased ${quantity} accounts`,
          data: {
            orderId: order._id,
            quantity,
            totalPrice,
            accounts: decryptedAccounts,
            status: 'completed',
          },
        });
      }

      if (lockResult.modifiedCount > 0) {
        await Account.updateMany(
          { _id: { $in: potentialIds }, status: 'locked_temp', lockedBy: userId },
          { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
        );
      }
    }

    // 2. External Provider
    const mappings = await ProductProviderMapping.find({
      localProductId: productId,
      isActive: true,
    })
      .populate('providerId')
      .sort({ priority: 1 });

    for (const mapping of mappings) {
      const provider = mapping.providerId as any;
      if (!provider || provider.status !== 'active' || !provider.isHealthy) continue;

      const startTime = Date.now();

      const reservedUser = await User.findOneAndUpdate(
        { _id: userId, status: 'active', balance: { $gte: totalPrice } },
        { $inc: { balance: -totalPrice } },
        { new: true }
      );

      if (!reservedUser) {
        return NextResponse.json({ success: false, error: 'Insufficient balance' }, { status: 400 });
      }

      const log = await ExternalOrderLog.create({
        providerId: provider._id,
        mappingId: mapping._id,
        externalProductId: mapping.externalProductId,
        quantity,
        status: 'pending',
        rawRequest: {
          externalProductId: mapping.externalProductId,
          quantity,
        },
        durationMs: 0,
      });

      try {
        const result = await apiEngine.buyProduct(
          provider as unknown as IProviderConfig,
          mapping.externalProductId,
          quantity
        );

        const durationMs = Date.now() - startTime;

        if (!result.success && result.isTimeoutOrNetworkError) {
          await ExternalOrderLog.findByIdAndUpdate(log._id, {
            status: 'pending',
            errorMessage: `[CẦN ĐỐI SOÁT] Timeout/Network error: ${result.error}`,
            rawResponse: result.rawResponse,
            durationMs,
          });

          (async () => {
            await sendTelegramAlert(
              `<b>🚨 KHẨN CẤP: Đơn API v1 mua ngoài bị Timeout (Cần đối soát)</b>\n` +
                `• <b>Nhà cung cấp:</b> ${provider.name}\n` +
                `• <b>Mã SP ngoài:</b> <code>${mapping.externalProductId}</code>\n` +
                `• <b>Số lượng:</b> ${quantity}\n` +
                `• <b>Khách hàng ID:</b> <code>${userId}</code>\n` +
                `• <b>Log ID:</b> <code>${log._id}</code>`
            );
          })();

          return NextResponse.json(
            {
              success: false,
              error: 'External provider timed out. Order is pending manual reconciliation.',
            },
            { status: 504 }
          );
        }

        if (!result.success || result.accounts.length === 0) {
          await User.findByIdAndUpdate(userId, { $inc: { balance: totalPrice } });

          await ExternalOrderLog.findByIdAndUpdate(log._id, {
            status: 'failed',
            errorMessage: result.error || 'API returned no accounts',
            rawResponse: result.rawResponse,
            durationMs,
          });
          await ProductProviderMapping.findByIdAndUpdate(mapping._id, {
            $inc: { totalFailed: 1 },
            lastError: result.error || 'API returned no accounts',
          });
          await Provider.findByIdAndUpdate(provider._id, { $inc: { totalOrdersPlaced: 1 } });
          continue;
        }

        const deliveredRawAccounts = result.accounts.slice(0, quantity);
        const deliveredCount = deliveredRawAccounts.length;
        const actualPrice = product.price * deliveredCount;
        const refundDiff = totalPrice - actualPrice;

        const finalUser = await User.findByIdAndUpdate(
          userId,
          {
            $inc: {
              ...(refundDiff > 0 ? { balance: refundDiff } : {}),
              totalPurchased: deliveredCount,
              totalSpent: actualPrice,
            },
          },
          { new: true }
        );

        const balanceAfter = finalUser ? finalUser.balance : reservedUser.balance + refundDiff;
        const balanceBefore = balanceAfter + actualPrice;

        checkAndAlertLowBalance(provider._id.toString());

        const decryptedAccounts = deliveredRawAccounts.map((acc) => ({
          username: acc.username,
          password: acc.password,
          email: acc.email,
          emailPassword: acc.emailPassword,
          phone: acc.phone,
          raw: acc._raw,
        }));

        const encryptedAccounts = deliveredRawAccounts.map((acc) => ({
          username: acc.username,
          password: encrypt(acc.password),
          email: acc.email,
          emailPassword: acc.emailPassword ? encrypt(acc.emailPassword) : undefined,
          phone: acc.phone,
          raw: acc._raw ? encrypt(acc._raw) : undefined,
        }));

        const order = await new Order({
          userId: new mongoose.Types.ObjectId(userId),
          productId: new mongoose.Types.ObjectId(productId),
          accountId: new mongoose.Types.ObjectId(),
          quantity: deliveredCount,
          totalPrice: actualPrice,
          status: 'completed',
          paymentMethod: 'wallet',
          paymentStatus: 'paid',
          accounts: encryptedAccounts,
          source: 'external',
          externalLogId: log._id,
          notes: 'API Purchase (External)',
        }).save();

        await Transaction.create({
          userId: new mongoose.Types.ObjectId(userId),
          type: 'purchase',
          amount: actualPrice,
          status: 'completed',
          method: 'wallet',
          description: `API v1 Purchase: ${deliveredCount}x ${product.title}`,
          relatedOrderId: order._id,
          balanceBefore,
          balanceAfter,
        });

        await ExternalOrderLog.findByIdAndUpdate(log._id, {
          localOrderId: order._id,
          status: 'success',
          externalOrderId: result.transId,
          parsedAccounts: encryptedAccounts,
          rawResponse: result.rawResponse,
          durationMs,
        });

        await ProductProviderMapping.findByIdAndUpdate(mapping._id, {
          $inc: { totalPurchased: deliveredCount },
          lastUsedAt: new Date(),
        });
        await Provider.findByIdAndUpdate(provider._id, {
          $inc: { totalOrdersPlaced: 1, totalSuccessOrders: 1 },
        });

        await logAction({
          action: 'api_v1_purchase_external',
          actor: userId,
          actorRole: 'customer',
          target: 'order',
          targetId: order._id.toString(),
          changes: [
            { field: 'totalPrice', oldValue: 0, newValue: actualPrice },
            { field: 'quantity', oldValue: 0, newValue: deliveredCount },
          ],
          status: 'success',
        });

        return NextResponse.json({
          success: true,
          message: `Successfully purchased ${deliveredCount} accounts`,
          data: {
            orderId: order._id,
            quantity: deliveredCount,
            totalPrice: actualPrice,
            accounts: decryptedAccounts,
            status: 'completed',
          },
        });
      } catch (err: any) {
        await User.findByIdAndUpdate(userId, { $inc: { balance: totalPrice } });

        await ExternalOrderLog.findByIdAndUpdate(log._id, {
          status: 'failed',
          errorMessage: err.message,
        });
        continue;
      }
    }

    return NextResponse.json({ success: false, error: 'Out of stock' }, { status: 400 });
  } finally {
    if (productLockOwner) {
      await releaseLock(productLockKey, productLockOwner);
    }
  }
}

async function buyService(serviceId: string, links: any[], note: string, userId: string) {
  if (!Array.isArray(links) || links.length === 0 || links.length > 50) {
    return NextResponse.json(
      { success: false, error: 'Links must be a non-empty array (max 50 items)' },
      { status: 400 }
    );
  }

  const serviceConfig = await ServicePricing.findOne({ _id: serviceId, isActive: true });
  if (!serviceConfig) {
    return NextResponse.json({ success: false, error: 'Service not found or inactive' }, { status: 404 });
  }

  const serverConfig = serviceConfig.servers.find((s: any) => s.isActive);
  if (!serverConfig) {
    return NextResponse.json({ success: false, error: 'No active server for this service' }, { status: 400 });
  }

  const minQuantity = serviceConfig.minQuantity || 1;
  const maxQuantity = serviceConfig.maxQuantity || 1_000_000;

  const normalizedLinks: { url: string; quantity: number }[] = [];
  for (const link of links) {
    const url = typeof link?.url === 'string' ? link.url.trim() : '';
    const qty = typeof link?.quantity === 'number' ? link.quantity : Number(String(link?.quantity ?? '').trim());

    if (!url || !Number.isInteger(qty) || qty < minQuantity || qty > maxQuantity) {
      return NextResponse.json(
        {
          success: false,
          error: `Each link must have a valid URL and integer quantity between ${minQuantity} and ${maxQuantity}`,
        },
        { status: 400 }
      );
    }
    normalizedLinks.push({ url, quantity: qty });
  }

  const basePrice = serviceConfig.basePrice;
  const serverMultiplier = serverConfig.priceMultiplier;
  const totalPrice = Math.ceil(
    normalizedLinks.reduce((sum, link) => sum + link.quantity * basePrice * serverMultiplier, 0)
  );

  if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
    return NextResponse.json({ success: false, error: 'Invalid total price calculated' }, { status: 400 });
  }

  const updatedUser = await User.findOneAndUpdate(
    { _id: userId, status: 'active', balance: { $gte: totalPrice } },
    { $inc: { balance: -totalPrice, totalSpent: totalPrice } },
    { new: true }
  );

  if (!updatedUser) {
    return NextResponse.json({ success: false, error: 'Insufficient balance' }, { status: 400 });
  }

  const balanceAfter = updatedUser.balance;
  const balanceBefore = balanceAfter + totalPrice;

  try {
    const serviceOrder = await new ServiceOrder({
      userId: new mongoose.Types.ObjectId(userId),
      serviceType: serviceConfig.serviceType || 'buff',
      platform: serviceConfig.platform,
      server: serverConfig.id,
      serverId: serverConfig.id,
      serverName: serverConfig.name,
      priceMultiplier: serverMultiplier,
      estimatedTime: serverConfig.estimatedTime || '6-12 giờ',
      productLinks: normalizedLinks,
      note: typeof note === 'string' ? note.trim() : 'API Purchase',
      totalPrice,
      basePrice,
      status: 'pending',
      paymentStatus: 'paid',
      paymentMethod: 'wallet',
    }).save();

    await Transaction.create({
      userId: new mongoose.Types.ObjectId(userId),
      type: 'purchase',
      amount: totalPrice,
      status: 'completed',
      method: 'wallet',
      description: `API v1 Service Order: ${serviceConfig.serviceName} - ${serverConfig.name}`,
      relatedOrderId: serviceOrder._id,
      balanceBefore,
      balanceAfter,
    });

    return NextResponse.json({
      success: true,
      message: 'Service order created',
      data: { orderId: serviceOrder._id, totalPrice, status: 'pending' },
    });
  } catch (saveErr) {
    await User.findByIdAndUpdate(userId, {
      $inc: { balance: totalPrice, totalSpent: -totalPrice },
    });
    throw saveErr;
  }
}
