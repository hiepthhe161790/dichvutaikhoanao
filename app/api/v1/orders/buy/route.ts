import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/api-auth';
import Product from '@/lib/models/Product';
import Category from '@/lib/models/Category';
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
import { escapeHtml } from '@/lib/utils/html';
import { apiLimiter } from '@/lib/rate-limiter';
import { invalidateCache } from '@/lib/cache-helper';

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

    const allowed = await apiLimiter.isAllowed(`v1-buy:${userId}`);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded. Please slow down requests.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { itemId, type, quantity = 1, links, note, server, quality, region, shippingInfo } = body;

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
      return await buyService(itemId, links, note, userId, { server, quality, region, shippingInfo });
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
    if (product.status !== 'available') {
      return NextResponse.json({ success: false, error: 'Product is currently out of stock or unavailable' }, { status: 400 });
    }
    if (!Number.isFinite(product.price) || product.price <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid product price configuration' }, { status: 400 });
    }
    if (product.category && mongoose.Types.ObjectId.isValid(String(product.category))) {
      const catActive = await Category.exists({ _id: product.category, status: 'active' });
      if (!catActive) {
        return NextResponse.json({ success: false, error: 'Product category is currently inactive' }, { status: 400 });
      }
    }

    const totalPrice = product.price * quantity;

    const user = await User.findById(userId).lean<{ status?: string; balance: number }>();
    if (!user || user.status !== 'active') {
      return NextResponse.json({ success: false, error: 'User account is not active' }, { status: 403 });
    }
    if (user.balance < totalPrice) {
      return NextResponse.json({ success: false, error: 'Insufficient balance' }, { status: 400 });
    }

    // Clean up stuck locked_temp accounts older than 5 minutes
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    await Account.updateMany(
      { productId, status: 'locked_temp', lockedAt: { $lt: fiveMinutesAgo } },
      { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
    );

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
          additionalInfo: acc.additionalInfo,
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
          relatedModel: 'Order',
          balanceBefore,
          balanceAfter,
        }).catch((txErr) => console.error('[API v1] Failed to log tx:', txErr));

        const [newAvailableCount, totalAccountCount, hasActiveExternalMapping] = await Promise.all([
          Account.countDocuments({ productId, status: 'available' }),
          Account.countDocuments({ productId }),
          ProductProviderMapping.exists({ localProductId: productId, isActive: true }),
        ]);

        await Product.findByIdAndUpdate(productId, {
          availableCount: newAvailableCount,
          accountCount: totalAccountCount,
          status: newAvailableCount > 0 || Boolean(hasActiveExternalMapping) ? 'available' : 'soldout',
        });
        await invalidateCache(`product_detail:${productId}`).catch(() => {});

        await logAction({
          action: 'api_v1_purchase_internal',
          actor: userId,
          actorRole: 'customer',
          target: 'order',
          targetId: order._id.toString(),
          changes: [
            { field: 'totalPrice', oldValue: 0, newValue: totalPrice },
            { field: 'quantity', oldValue: 0, newValue: quantity },
          ],
          status: 'success',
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

    // Release product lock BEFORE slow external HTTP calls!
    if (productLockOwner) {
      await releaseLock(productLockKey, productLockOwner);
      productLockOwner = null;
    }

    // 2. External Provider
    const mappings = await ProductProviderMapping.find({
      localProductId: productId,
      isActive: true,
    })
      .populate({ path: 'providerId', select: '+authValue' })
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
        userId: new mongoose.Types.ObjectId(userId),
        localProductId: new mongoose.Types.ObjectId(productId),
        heldAmount: totalPrice,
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

      let result;
      try {
        result = await apiEngine.buyProduct(
          provider as unknown as IProviderConfig,
          mapping.externalProductId,
          quantity
        );
      } catch (unexpectedErr: any) {
        result = {
          success: false,
          accounts: [],
          error: unexpectedErr?.message || 'Unexpected external call error',
          isTimeoutOrNetworkError: true,
        };
      }

      const durationMs = Date.now() - startTime;

      const needsManualReconcile =
        (!result.success && result.isTimeoutOrNetworkError) ||
        (result.success && result.accounts.length === 0);

      if (needsManualReconcile) {
        const holdReason = result.success
          ? '[CẦN ĐỐI SOÁT] Provider returned success with 0 parsed accounts'
          : `[CẦN ĐỐI SOÁT] Timeout/Network error: ${result.error}`;

        const pendingOrder = await new Order({
          userId: new mongoose.Types.ObjectId(userId),
          productId: new mongoose.Types.ObjectId(productId),
          accountId: new mongoose.Types.ObjectId(),
          quantity,
          totalPrice,
          status: 'pending',
          paymentMethod: 'wallet',
          paymentStatus: 'paid',
          accounts: [],
          source: 'external',
          externalLogId: log._id,
          notes: `API Purchase pending reconciliation (${provider.name})`,
        }).save();

        await Transaction.create({
          userId: new mongoose.Types.ObjectId(userId),
          type: 'purchase',
          amount: totalPrice,
          status: 'pending',
          method: 'wallet',
          relatedOrderId: pendingOrder._id,
          relatedModel: 'Order',
          description: `API v1 Pending Reconciliation #${pendingOrder._id.toString().slice(-8).toUpperCase()}`,
          balanceBefore: reservedUser.balance + totalPrice,
          balanceAfter: reservedUser.balance,
        }).catch(() => {});

        await ExternalOrderLog.findByIdAndUpdate(log._id, {
          localOrderId: pendingOrder._id,
          status: 'pending',
          externalOrderId: result.transId,
          errorMessage: holdReason,
          rawResponse: result.rawResponse,
          durationMs,
        });

        (async () => {
          await sendTelegramAlert(
            `<b>🚨 KHẨN CẤP: Đơn API v1 cần đối soát thủ công</b>\n` +
              `• <b>Nhà cung cấp:</b> ${escapeHtml(provider.name)}\n` +
              `• <b>Mã SP ngoài:</b> <code>${escapeHtml(mapping.externalProductId)}</code>\n` +
              `• <b>Số lượng:</b> ${quantity}\n` +
              `• <b>Đơn nội bộ:</b> <code>#${pendingOrder._id.toString().slice(-8).toUpperCase()}</code>\n` +
              `• <b>Log ID:</b> <code>${log._id}</code>`
          );
        })();

        return NextResponse.json(
          {
            success: false,
            error: 'External provider timed out. Order is pending manual reconciliation.',
            data: { orderId: pendingOrder._id, status: 'pending' },
          },
          { status: 504 }
        );
      }

      if (!result.success) {
        await User.findByIdAndUpdate(userId, { $inc: { balance: totalPrice } });

        await ExternalOrderLog.findByIdAndUpdate(log._id, {
          status: 'failed',
          heldAmount: 0,
          errorMessage: result.error || 'Provider rejected order',
          rawResponse: result.rawResponse,
          durationMs,
        });
        await ProductProviderMapping.findByIdAndUpdate(mapping._id, {
          $inc: { totalFailed: 1 },
          lastError: result.error || 'Provider rejected order',
        });
        await Provider.findByIdAndUpdate(provider._id, { $inc: { totalOrdersPlaced: 1 } });
        continue;
      }

      const deliveredRawAccounts = result.accounts.slice(0, quantity);
      const deliveredCount = deliveredRawAccounts.length;
      const actualPrice = product.price * deliveredCount;
      const refundDiff = totalPrice - actualPrice;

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

      await ExternalOrderLog.findByIdAndUpdate(log._id, {
        status: 'success',
        heldAmount: 0,
        externalOrderId: result.transId,
        parsedAccounts: encryptedAccounts,
        rawResponse: result.rawResponse,
        durationMs,
      });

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

      await ExternalOrderLog.findByIdAndUpdate(log._id, { localOrderId: order._id });

      await Transaction.create({
        userId: new mongoose.Types.ObjectId(userId),
        type: 'purchase',
        amount: actualPrice,
        status: 'completed',
        method: 'wallet',
        description: `API v1 Purchase: ${deliveredCount}x ${product.title}`,
        relatedOrderId: order._id,
        relatedModel: 'Order',
        balanceBefore,
        balanceAfter,
      }).catch(() => {});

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
    }

    return NextResponse.json({ success: false, error: 'Out of stock' }, { status: 400 });
  } finally {
    if (productLockOwner) {
      await releaseLock(productLockKey, productLockOwner);
    }
  }
}

async function buyService(
  serviceId: string,
  links: any[],
  note: string,
  userId: string,
  options: { server?: string; quality?: string; region?: string; shippingInfo?: any }
) {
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

  const activeServers = (serviceConfig.servers || []).filter((s: any) => s.isActive);
  if (activeServers.length === 0) {
    return NextResponse.json({ success: false, error: 'No active server for this service' }, { status: 400 });
  }

  let serverConfig;
  if (options.server) {
    serverConfig = activeServers.find((s: any) => s.id === options.server);
    if (!serverConfig) {
      return NextResponse.json({ success: false, error: 'Invalid or inactive server option' }, { status: 400 });
    }
  } else {
    // Pick lowest priceMultiplier active server so default matches minimum quoted price in /api/v1/services
    serverConfig = [...activeServers].sort(
      (a: any, b: any) => (a.priceMultiplier || 1) - (b.priceMultiplier || 1)
    )[0];
  }

  const activeQualities = (serviceConfig.qualityOptions || []).filter((q: any) => q.isActive);
  let qualityMultiplier = 1.0;
  let selectedQualityId = options.quality || 'standard';

  if (activeQualities.length > 0) {
    if (options.quality) {
      const qCfg = activeQualities.find((q: any) => q.id === options.quality);
      if (!qCfg) {
        return NextResponse.json({ success: false, error: 'Invalid or inactive quality option' }, { status: 400 });
      }
      qualityMultiplier = qCfg.priceMultiplier;
    } else {
      const lowestQ = [...activeQualities].sort(
        (a: any, b: any) => (a.priceMultiplier || 1) - (b.priceMultiplier || 1)
      )[0];
      selectedQualityId = lowestQ.id;
      qualityMultiplier = lowestQ.priceMultiplier;
    }
  }

  const serviceType = String(serviceConfig.serviceType || 'buff');
  const requiresShipping = serviceType.includes('order');
  if (requiresShipping) {
    const si = options.shippingInfo;
    if (
      !si ||
      typeof si.fullName !== 'string' ||
      !si.fullName.trim() ||
      typeof si.phoneNumber !== 'string' ||
      si.phoneNumber.trim().length < 10 ||
      typeof si.address !== 'string' ||
      !si.address.trim() ||
      typeof si.province !== 'string' ||
      !si.province.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'shippingInfo (fullName, phoneNumber >= 10 digits, address, province) is required for order services',
        },
        { status: 400 }
      );
    }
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
    normalizedLinks.reduce(
      (sum, link) => sum + link.quantity * basePrice * serverMultiplier * qualityMultiplier,
      0
    )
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
      serviceType,
      platform: serviceConfig.platform,
      server: serverConfig.id,
      serverId: serverConfig.id,
      serverName: serverConfig.name,
      priceMultiplier: serverMultiplier,
      quality: selectedQualityId,
      region: typeof options.region === 'string' ? options.region : undefined,
      ...(requiresShipping && { shippingInfo: options.shippingInfo }),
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
      relatedModel: 'ServiceOrder',
      balanceBefore,
      balanceAfter,
    }).catch(() => {});

    await logAction({
      action: 'api_v1_service_order',
      actor: userId,
      actorRole: 'customer',
      target: 'service_order',
      targetId: serviceOrder._id.toString(),
      changes: [{ field: 'totalPrice', oldValue: 0, newValue: totalPrice }],
      status: 'success',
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
