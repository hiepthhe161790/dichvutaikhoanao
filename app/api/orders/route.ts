import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Order from '@/lib/models/Order';
import Account from '@/lib/models/Account';
import Product from '@/lib/models/Product';
import Category from '@/lib/models/Category';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import ExternalOrderLog from '@/lib/models/ExternalOrderLog';
import Provider from '@/lib/models/Provider';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { apiEngine } from '@/lib/integrations/engine';
import type { IProviderConfig } from '@/lib/integrations/types';
import { checkAndAlertLowBalance } from '@/lib/integrations/balance-checker';
import mongoose from 'mongoose';
import { logAction } from '@/lib/utils/logger';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { encrypt, decrypt } from '@/lib/encryption';
import { acquireLock, releaseLock } from '@/lib/lock';
import { escapeHtml } from '@/lib/utils/html';
import { invalidateCache } from '@/lib/cache-helper';

const MAX_ORDER_QUANTITY = 1000;

// GET /api/orders - Lấy danh sách đơn hàng của user
export async function GET(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }
    const userId = decoded.userId;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));

    const query: Record<string, unknown> = { userId: new mongoose.Types.ObjectId(userId) };
    if (status) {
      query.status = status;
    }

    const [total, ordersRaw] = await Promise.all([
      Order.countDocuments(query),
      Order.find(query)
        .populate('productId', 'title price platform')
        .populate('accountId', '_id status')
        .populate('userId', '_id email username phone fullName balance totalSpent status')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const orders = ordersRaw.map((order: any) => {
      // Hide credentials if order was refunded or cancelled
      if (order.status === 'refunded' || order.status === 'cancelled') {
        delete order.account;
        order.accounts = [];
        return order;
      }

      if (order.account) {
        order.account.password = decrypt(order.account.password);
        if (order.account.emailPassword) {
          order.account.emailPassword = decrypt(order.account.emailPassword);
        }
      }
      if (order.accounts && order.accounts.length > 0) {
        order.accounts = order.accounts.map((acc: any) => ({
          ...acc,
          password: decrypt(acc.password),
          emailPassword: acc.emailPassword ? decrypt(acc.emailPassword) : undefined,
          raw: acc.raw ? decrypt(acc.raw) : undefined,
        }));
      }
      return order;
    });

    return NextResponse.json({
      success: true,
      data: orders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}

// POST /api/orders - Tạo đơn hàng mới (mua hàng — Dual-Source)
export async function POST(request: NextRequest) {
  let userLockKey = '';
  let productLockKey = '';
  let userLockOwner: string | null = null;
  let productLockOwner: string | null = null;

  try {
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'Hệ thống cơ sở dữ liệu đang bận' }, { status: 503 });

    const token = getTokenFromCookies(request);
    if (!token) return NextResponse.json({ success: false, error: 'Vui lòng đăng nhập để mua hàng' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, error: 'Phiên đăng nhập không hợp lệ' }, { status: 401 });
    const userId = decoded.userId;

    const body = await request.json();
    const { productId, quantity = 1, coupon } = body;

    const numericQuantity = typeof quantity === 'number' ? quantity : Number(String(quantity).trim());
    if (
      !productId ||
      typeof productId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(productId) ||
      !Number.isInteger(numericQuantity) ||
      numericQuantity < 1 ||
      numericQuantity > MAX_ORDER_QUANTITY
    ) {
      return NextResponse.json(
        { success: false, error: `Số lượng mua phải là số nguyên từ 1 đến ${MAX_ORDER_QUANTITY}` },
        { status: 400 }
      );
    }

    userLockKey = `lock:user:${userId}`;
    productLockKey = `lock:product:${productId}`;

    userLockOwner = await acquireLock(userLockKey, 5, 200);
    if (!userLockOwner) {
      return NextResponse.json(
        { success: false, error: 'Yêu cầu của bạn đang được xử lý, vui lòng không bấm liên tiếp.' },
        { status: 409 }
      );
    }

    productLockOwner = await acquireLock(productLockKey, 15, 100);
    if (!productLockOwner) {
      await releaseLock(userLockKey, userLockOwner);
      userLockOwner = null;
      return NextResponse.json(
        { success: false, error: 'Hệ thống đang bận xử lý giao dịch sản phẩm này, vui lòng thử lại sau giây lát.' },
        { status: 409 }
      );
    }

    const product = await Product.findById(productId);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy sản phẩm' }, { status: 404 });
    }

    if (product.status !== 'available') {
      return NextResponse.json({ success: false, error: 'Sản phẩm hiện đã hết hàng hoặc tạm ngừng bán' }, { status: 400 });
    }

    if (!Number.isFinite(product.price) || product.price <= 0) {
      return NextResponse.json({ success: false, error: 'Giá sản phẩm chưa được cấu hình hợp lệ' }, { status: 400 });
    }

    if (product.category && mongoose.Types.ObjectId.isValid(String(product.category))) {
      const categoryActive = await Category.exists({ _id: product.category, status: 'active' });
      if (!categoryActive) {
        return NextResponse.json({ success: false, error: 'Danh mục sản phẩm này hiện đang tạm ẩn' }, { status: 400 });
      }
    }

    const totalPrice = product.price * numericQuantity;

    const user = await User.findById(userId).lean<{ status?: string; balance: number }>();
    if (!user) return NextResponse.json({ success: false, error: 'Không tìm thấy người dùng' }, { status: 404 });
    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đã bị khóa hoặc tạm ngưng giao dịch.' },
        { status: 403 }
      );
    }
    if (user.balance < totalPrice) {
      return NextResponse.json(
        { success: false, error: `Số dư không đủ. Cần thêm ${(totalPrice - user.balance).toLocaleString('vi-VN')}đ` },
        { status: 400 }
      );
    }

    // Dọn dẹp các tài khoản locked_temp bị treo quá 5 phút trước khi lấy hàng
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    await Account.updateMany(
      { productId, status: 'locked_temp', lockedAt: { $lt: fiveMinutesAgo } },
      { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
    );

    // ─── NGUỒN 1: Kho nội bộ ──────────────────────────────────────────────
    const potentialAccounts = await Account.find({ productId, status: 'available' }).limit(numericQuantity);

    if (potentialAccounts.length >= numericQuantity) {
      const potentialIds = potentialAccounts.map((acc) => acc._id);

      const lockResult = await Account.updateMany(
        { _id: { $in: potentialIds }, status: 'available' },
        { $set: { status: 'locked_temp', lockedBy: userId, lockedAt: new Date() } }
      );

      if (lockResult.modifiedCount >= numericQuantity) {
        const updatedUser = await User.findOneAndUpdate(
          { _id: userId, status: 'active', balance: { $gte: totalPrice } },
          { $inc: { balance: -totalPrice, totalPurchased: numericQuantity, totalSpent: totalPrice } },
          { new: true }
        );

        if (!updatedUser) {
          await Account.updateMany(
            { _id: { $in: potentialIds }, status: 'locked_temp', lockedBy: userId },
            { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
          );
          return NextResponse.json({ success: false, error: 'Số dư không đủ hoặc tài khoản không hợp lệ.' }, { status: 400 });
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
            quantity: numericQuantity,
            totalPrice,
            status: 'completed',
            paymentMethod: 'wallet',
            paymentStatus: 'paid',
            accounts: accountsData,
            source: 'internal',
            notes: `Mua ${numericQuantity} tài khoản từ ${product.title}`,
          }).save();

          await Account.updateMany(
            { _id: { $in: potentialIds } },
            {
              $set: { status: 'sold', soldAt: new Date(), soldTo: new mongoose.Types.ObjectId(userId) },
              $unset: { lockedBy: '', lockedAt: '' },
            }
          );
        } catch (orderSaveErr) {
          await User.findByIdAndUpdate(userId, {
            $inc: { balance: totalPrice, totalPurchased: -numericQuantity, totalSpent: -totalPrice },
          });
          await Account.updateMany(
            { _id: { $in: potentialIds }, status: 'locked_temp', lockedBy: userId },
            { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
          );
          throw orderSaveErr;
        }

        await Transaction.create({
          userId: new mongoose.Types.ObjectId(userId),
          type: 'purchase',
          amount: totalPrice,
          status: 'completed',
          method: 'wallet',
          description: `Mua ${numericQuantity} tài khoản ${product.title}`,
          relatedOrderId: order._id,
          relatedModel: 'Order',
          balanceBefore,
          balanceAfter,
        }).catch((txErr) => console.error('[Orders] Failed to record ledger entry:', txErr));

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
          action: 'purchase_internal',
          actor: userId,
          actorRole: 'customer',
          target: 'order',
          targetId: order._id.toString(),
          changes: [
            { field: 'totalPrice', oldValue: 0, newValue: totalPrice },
            { field: 'quantity', oldValue: 0, newValue: numericQuantity },
            { field: 'source', oldValue: '', newValue: 'internal' },
          ],
          status: 'success',
        });

        const decryptedAccounts = accountsData.map((acc) => ({
          ...acc,
          password: decrypt(acc.password),
          emailPassword: acc.emailPassword ? decrypt(acc.emailPassword) : undefined,
          raw: acc.raw ? decrypt(acc.raw) : undefined,
        }));

        return NextResponse.json(
          {
            success: true,
            message: `Mua thành công ${numericQuantity} tài khoản`,
            data: {
              orderId: order._id,
              quantity: numericQuantity,
              totalPrice,
              accounts: decryptedAccounts,
              source: 'internal',
            },
          },
          { status: 201 }
        );
      }

      if (lockResult.modifiedCount > 0) {
        await Account.updateMany(
          { _id: { $in: potentialIds }, status: 'locked_temp', lockedBy: userId },
          { $set: { status: 'available' }, $unset: { lockedBy: '', lockedAt: '' } }
        );
      }
    }

    const internalCount = potentialAccounts.length;

    // Release productLock BEFORE slow external HTTP calls so concurrent buyers don't get 409 blocked for 15s!
    if (productLockOwner) {
      await releaseLock(productLockKey, productLockOwner);
      productLockOwner = null;
    }

    // ─── NGUỒN 2: Provider ngoài (Fallback chain theo priority) ──────────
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
        return NextResponse.json({ success: false, error: 'Số dư không đủ.' }, { status: 400 });
      }

      const log = await ExternalOrderLog.create({
        userId: new mongoose.Types.ObjectId(userId),
        localProductId: new mongoose.Types.ObjectId(productId),
        heldAmount: totalPrice,
        providerId: provider._id,
        mappingId: mapping._id,
        externalProductId: mapping.externalProductId,
        quantity: numericQuantity,
        status: 'pending',
        rawRequest: {
          externalProductId: mapping.externalProductId,
          quantity: numericQuantity,
          coupon,
        },
        durationMs: 0,
      });

      // Narrow try/catch strictly around external HTTP call!
      let result;
      try {
        result = await apiEngine.buyProduct(
          provider as unknown as IProviderConfig,
          mapping.externalProductId,
          numericQuantity,
          coupon
        );
      } catch (unexpectedHttpErr: any) {
        result = {
          success: false,
          accounts: [],
          error: unexpectedHttpErr?.message || 'Unexpected external call error',
          isTimeoutOrNetworkError: true,
        };
      }

      const durationMs = Date.now() - startTime;

      // CASE A: Network timeout OR provider reported success=true with 0 parsed accounts
      // -> Hold funds safely, create pending Order + pending Transaction for full visibility, DO NOT buy again on Provider #2!
      const needsManualReconcile =
        (!result.success && result.isTimeoutOrNetworkError) ||
        (result.success && result.accounts.length === 0);

      if (needsManualReconcile) {
        const holdReason = result.success
          ? '[CẦN ĐỐI SOÁT] Nhà cung cấp báo thành công nhưng chưa trích xuất được tài khoản'
          : `[CẦN ĐỐI SOÁT] Timeout/Network error: ${result.error}`;

        const pendingOrder = await new Order({
          userId: new mongoose.Types.ObjectId(userId),
          productId: new mongoose.Types.ObjectId(productId),
          accountId: new mongoose.Types.ObjectId(),
          quantity: numericQuantity,
          totalPrice,
          status: 'pending',
          paymentMethod: 'wallet',
          paymentStatus: 'paid',
          accounts: [],
          source: 'external',
          externalLogId: log._id,
          notes: `Đơn hàng đang chờ hệ thống đối soát từ nhà cung cấp (${provider.name})`,
        }).save();

        await Transaction.create({
          userId: new mongoose.Types.ObjectId(userId),
          type: 'purchase',
          amount: totalPrice,
          status: 'pending',
          method: 'wallet',
          relatedOrderId: pendingOrder._id,
          relatedModel: 'Order',
          description: `Tạm giữ đối soát đơn #${pendingOrder._id.toString().slice(-8).toUpperCase()} (${numericQuantity}x ${product.title})`,
          balanceBefore: reservedUser.balance + totalPrice,
          balanceAfter: reservedUser.balance,
        }).catch((e) => console.error('[Orders] Pending tx log error:', e));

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
            `<b>🚨 KHẨN CẤP: Đơn mua ngoài cần đối soát thủ công</b>\n` +
              `• <b>Nhà cung cấp:</b> ${escapeHtml(provider.name)}\n` +
              `• <b>Mã SP ngoài:</b> <code>${escapeHtml(mapping.externalProductId)}</code>\n` +
              `• <b>Số lượng:</b> ${numericQuantity}\n` +
              `• <b>Đơn nội bộ:</b> <code>#${pendingOrder._id.toString().slice(-8).toUpperCase()}</code>\n` +
              `• <b>Số tiền đang tạm giữ:</b> ${totalPrice.toLocaleString('vi-VN')} VNĐ\n` +
              `• <b>Log ID:</b> <code>${log._id}</code>\n` +
              `• <b>Chi tiết:</b> <code>${escapeHtml(holdReason)}</code>\n` +
              `<i>Vui lòng vào Admin → API Ngoài → Lịch sử giao dịch để Hoàn tiền hoặc Xác nhận giao đơn!</i>`
          );
        })();

        return NextResponse.json(
          {
            success: false,
            error:
              'Nhà cung cấp phản hồi chậm. Đơn hàng của bạn đã được ghi nhận ở trạng thái Đang đối soát trong Lịch sử mua hàng, quản trị viên sẽ xử lý hoặc hoàn tiền ngay.',
            orderId: pendingOrder._id,
          },
          { status: 504 }
        );
      }

      // CASE B: Explicit provider failure (e.g. out of stock on provider #1, no charge occurred) -> safe to refund & try Provider #2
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

        (async () => {
          const telegramMessage =
            `<b>⚠️ Cảnh báo: Mua hàng ngoài thất bại</b>\n` +
            `• <b>Nhà cung cấp:</b> ${escapeHtml(provider.name)}\n` +
            `• <b>Mã sản phẩm ngoài:</b> <code>${escapeHtml(mapping.externalProductId)}</code>\n` +
            `• <b>Số lượng mua:</b> ${numericQuantity}\n` +
            `• <b>Chi tiết lỗi:</b> <code>${escapeHtml(result.error || 'Rejected')}</code>\n` +
            `<i>Hệ thống đã tự động hoàn trả số dư (${totalPrice.toLocaleString('vi-VN')} VNĐ) vào ví khách hàng.</i>`;
          await sendTelegramAlert(telegramMessage);
        })();

        continue;
      }

      // CASE C: Provider succeeded & returned accounts!
      // Persist paid credentials into ExternalOrderLog FIRST so they can NEVER be lost even if a later step errors!
      const deliveredRawAccounts = result.accounts.slice(0, numericQuantity);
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
        notes: `Mua ${deliveredCount} tài khoản từ ${provider.name} (${mapping.externalProductId})`,
      }).save();

      await ExternalOrderLog.findByIdAndUpdate(log._id, { localOrderId: order._id });

      await Transaction.create({
        userId: new mongoose.Types.ObjectId(userId),
        type: 'purchase',
        amount: actualPrice,
        status: 'completed',
        method: 'wallet',
        description: `Mua ${deliveredCount} tài khoản ${product.title}`,
        relatedOrderId: order._id,
        relatedModel: 'Order',
        balanceBefore,
        balanceAfter,
      }).catch((txErr) => console.error('[Orders] External tx log error:', txErr));

      await ProductProviderMapping.findByIdAndUpdate(mapping._id, {
        $inc: { totalPurchased: deliveredCount },
        lastUsedAt: new Date(),
      });
      await Provider.findByIdAndUpdate(provider._id, {
        $inc: { totalOrdersPlaced: 1, totalSuccessOrders: 1 },
      });

      await logAction({
        action: 'purchase_external',
        actor: userId,
        actorRole: 'customer',
        target: 'order',
        targetId: order._id.toString(),
        changes: [
          { field: 'totalPrice', oldValue: 0, newValue: actualPrice },
          { field: 'quantity', oldValue: 0, newValue: deliveredCount },
          { field: 'provider', oldValue: '', newValue: provider.name },
        ],
        status: 'success',
      });

      return NextResponse.json(
        {
          success: true,
          message: `Mua thành công ${deliveredCount} tài khoản`,
          data: {
            orderId: order._id,
            quantity: deliveredCount,
            totalPrice: actualPrice,
            accounts: decryptedAccounts,
            source: 'external',
          },
        },
        { status: 201 }
      );
    }

    const hasExternalMappings = mappings.length > 0;

    let errorMsg = 'Sản phẩm đã hết hàng.';
    if (internalCount > 0 && internalCount < numericQuantity) {
      errorMsg = `Kho nội bộ chỉ còn ${internalCount} tài khoản (cần ${numericQuantity}).`;
    } else if (hasExternalMappings) {
      errorMsg = 'Hết hàng. Tất cả nhà cung cấp ngoài đều tạm hết kho, vui lòng thử lại sau.';
    }

    return NextResponse.json({ success: false, error: errorMsg }, { status: 400 });
  } catch (error) {
    console.error('Create order error:', error);
    return NextResponse.json({ success: false, error: 'Có lỗi xảy ra khi xử lý đơn hàng, vui lòng thử lại' }, { status: 500 });
  } finally {
    if (productLockOwner) {
      await releaseLock(productLockKey, productLockOwner);
    }
    if (userLockOwner) {
      await releaseLock(userLockKey, userLockOwner);
    }
  }
}
