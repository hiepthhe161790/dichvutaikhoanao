import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import ServiceOrder from '@/lib/models/ServiceOrder';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import mongoose from 'mongoose';
import ServicePricing from '@/lib/models/ServicePricing';
import { acquireLock, releaseLock } from '@/lib/lock';

// GET /api/service-orders - Lấy danh sách đơn dịch vụ của user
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
    const platform = searchParams.get('platform');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));

    const query: Record<string, unknown> = { userId: new mongoose.Types.ObjectId(userId) };
    if (status) {
      query.status = status;
    }
    if (platform) {
      query.platform = platform;
    }

    const [total, orders] = await Promise.all([
      ServiceOrder.countDocuments(query),
      ServiceOrder.find(query)
        .populate('userId', 'email username fullName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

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
    console.error('Get service orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch service orders' },
      { status: 500 }
    );
  }
}

// POST /api/service-orders - Tạo đơn dịch vụ mới
export async function POST(request: NextRequest) {
  let userUpdated = false;
  let createdOrder: any = null;
  let createdTransaction: any = null;
  let previousBalance = 0;
  let userId = '';
  let totalPrice = 0;
  let userLockKey = '';
  let userLockOwner: string | null = null;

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
    userId = decoded.userId;

    userLockKey = `lock:user:${userId}`;
    userLockOwner = await acquireLock(userLockKey, 5, 200);
    if (!userLockOwner) {
      return NextResponse.json(
        { success: false, error: 'Yêu cầu của bạn đang được xử lý, vui lòng không bấm đúp liên tiếp.' },
        { status: 409 }
      );
    }

    const body = await request.json();
    const {
      serviceType,
      server,
      region,
      quality,
      productLinks,
      shippingInfo,
      note,
    } = body;

    if (
      !serviceType ||
      typeof serviceType !== 'string' ||
      !server ||
      typeof server !== 'string' ||
      !Array.isArray(productLinks) ||
      productLinks.length === 0 ||
      productLinks.length > 50
    ) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid required fields' },
        { status: 400 }
      );
    }

    const serviceConfig = await ServicePricing.findOne({ serviceType, isActive: true });
    if (!serviceConfig) {
      return NextResponse.json(
        { success: false, error: 'Invalid or inactive service type' },
        { status: 400 }
      );
    }

    const minQuantity = serviceConfig.minQuantity || 1;
    const maxQuantity = serviceConfig.maxQuantity || 1_000_000;

    // Strictly normalize and validate every link quantity using Number() + Number.isInteger()
    const normalizedLinks: { url: string; quantity: number }[] = [];
    for (const link of productLinks) {
      const url = typeof link?.url === 'string' ? link.url.trim() : '';
      const qty =
        typeof link?.quantity === 'number'
          ? link.quantity
          : Number(String(link?.quantity ?? '').trim());

      if (!url || !Number.isInteger(qty) || qty < minQuantity) {
        return NextResponse.json(
          {
            success: false,
            error: `Link sản phẩm không hợp lệ. Số lượng phải là số nguyên tối thiểu từ ${minQuantity}`,
          },
          { status: 400 }
        );
      }
      if (qty > maxQuantity) {
        return NextResponse.json(
          {
            success: false,
            error: `Link sản phẩm vượt quá giới hạn. Số lượng tối đa là ${maxQuantity}`,
          },
          { status: 400 }
        );
      }
      normalizedLinks.push({ url, quantity: qty });
    }

    const serverConfig = serviceConfig.servers.find((s: any) => s.id === server && s.isActive);
    if (!serverConfig) {
      return NextResponse.json(
        { success: false, error: 'Invalid or inactive server' },
        { status: 400 }
      );
    }

    const activeQualities = (serviceConfig.qualityOptions || []).filter((q: any) => q.isActive);
    let qualityMultiplier = 1.0;
    const selectedQualityId = quality || 'standard';

    if (activeQualities.length > 0) {
      const qualityConfig = activeQualities.find((q: any) => q.id === selectedQualityId);
      if (!qualityConfig) {
        return NextResponse.json(
          { success: false, error: 'Invalid or inactive quality option' },
          { status: 400 }
        );
      }
      qualityMultiplier = qualityConfig.priceMultiplier;
    }

    const requiresShipping = serviceType.includes('order');
    if (requiresShipping) {
      if (
        !shippingInfo ||
        typeof shippingInfo.fullName !== 'string' ||
        !shippingInfo.fullName.trim() ||
        typeof shippingInfo.phoneNumber !== 'string' ||
        !shippingInfo.phoneNumber.trim() ||
        typeof shippingInfo.address !== 'string' ||
        !shippingInfo.address.trim() ||
        typeof shippingInfo.province !== 'string' ||
        !shippingInfo.province.trim()
      ) {
        return NextResponse.json(
          { success: false, error: 'Missing shipping information for order service' },
          { status: 400 }
        );
      }
      if (shippingInfo.phoneNumber.trim().length < 10) {
        return NextResponse.json(
          { success: false, error: 'Invalid phone number' },
          { status: 400 }
        );
      }
    }

    const basePrice = serviceConfig.basePrice;
    const serverMultiplier = serverConfig.priceMultiplier;

    totalPrice = Math.ceil(
      normalizedLinks.reduce(
        (sum, link) => sum + link.quantity * basePrice * serverMultiplier * qualityMultiplier,
        0
      )
    );

    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid total price calculated' },
        { status: 400 }
      );
    }

    const user = await User.findOneAndUpdate(
      { _id: userId, status: 'active', balance: { $gte: totalPrice } },
      { $inc: { balance: -totalPrice, totalSpent: totalPrice } },
      { new: true }
    );

    if (!user) {
      const actualUser = await User.findById(userId).lean<{ status?: string; balance?: number }>();
      if (!actualUser) {
        return NextResponse.json(
          { success: false, error: 'User not found' },
          { status: 404 }
        );
      }
      if (actualUser.status !== 'active') {
        return NextResponse.json(
          { success: false, error: 'Tài khoản của bạn đã bị khóa hoặc tạm ngưng giao dịch.' },
          { status: 403 }
        );
      }

      const currentBalance = actualUser.balance || 0;
      return NextResponse.json(
        {
          success: false,
          error: `Số dư tài khoản không đủ. Cần thêm ${(totalPrice - currentBalance).toLocaleString('vi-VN')}đ nữa.`,
          required: totalPrice,
          current: currentBalance,
          shortage: totalPrice - currentBalance,
        },
        { status: 400 }
      );
    }
    userUpdated = true;
    previousBalance = user.balance + totalPrice;

    const serviceOrder = new ServiceOrder({
      userId: new mongoose.Types.ObjectId(userId),
      serviceType,
      platform: serviceConfig.platform,
      server,
      serverId: serverConfig.id,
      serverName: serverConfig.name,
      priceMultiplier: serverMultiplier,
      estimatedTime: serverConfig.estimatedTime,
      region,
      quality: selectedQualityId,
      qualityMultiplier,
      productLinks: normalizedLinks,
      shippingInfo: requiresShipping ? shippingInfo : undefined,
      note: typeof note === 'string' ? note.trim() : undefined,
      totalPrice,
      basePrice,
      status: 'pending',
      paymentStatus: 'paid',
      paymentMethod: 'wallet',
    });

    createdOrder = await serviceOrder.save();

    const transaction = new Transaction({
      userId: new mongoose.Types.ObjectId(userId),
      type: 'purchase',
      method: 'wallet',
      amount: totalPrice,
      balanceBefore: previousBalance,
      balanceAfter: user.balance,
      status: 'completed',
      description: `Service order: ${serviceConfig.serviceName} - ${serverConfig.name}`,
      relatedOrderId: serviceOrder._id,
    });

    createdTransaction = await transaction.save();

    return NextResponse.json(
      {
        success: true,
        data: {
          order: createdOrder,
          transaction: createdTransaction,
        },
        message: 'Service order created successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create service order error:', error);

    try {
      if (userUpdated) {
        await User.findByIdAndUpdate(userId, {
          $inc: { balance: totalPrice, totalSpent: -totalPrice },
        });
      }
      if (createdOrder) {
        await ServiceOrder.findByIdAndDelete(createdOrder._id);
      }
      if (createdTransaction) {
        await Transaction.findByIdAndDelete(createdTransaction._id);
      }
    } catch (rollbackError) {
      console.error('Rollback error:', rollbackError);
    }

    return NextResponse.json(
      { success: false, error: 'Failed to create service order' },
      { status: 500 }
    );
  } finally {
    if (userLockOwner) {
      await releaseLock(userLockKey, userLockOwner);
    }
  }
}
