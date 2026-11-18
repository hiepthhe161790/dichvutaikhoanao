import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Order from '@/lib/models/Order';
import User from '@/lib/models/User';
import Product from '@/lib/models/Product';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { logAction } from '@/lib/utils/logger';
import mongoose from 'mongoose';
import { decrypt } from '@/lib/encryption';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/orders
export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (decoded.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const paymentStatus = searchParams.get('paymentStatus');
    const search = (searchParams.get('search') || '').trim();
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;

    const query: Record<string, unknown> = {};
    if (status && status !== 'all') {
      query.status = status;
    }
    if (paymentStatus && paymentStatus !== 'all') {
      query.paymentStatus = paymentStatus;
    }

    if (search) {
      const safeRegex = escapeRegex(search);
      const [matchedUsers, matchedProducts] = await Promise.all([
        User.find({
          $or: [
            { email: { $regex: safeRegex, $options: 'i' } },
            { fullName: { $regex: safeRegex, $options: 'i' } },
            { phone: { $regex: safeRegex, $options: 'i' } },
          ],
        })
          .select('_id')
          .lean<Array<{ _id: mongoose.Types.ObjectId }>>(),
        Product.find({
          title: { $regex: safeRegex, $options: 'i' },
        })
          .select('_id')
          .lean<Array<{ _id: mongoose.Types.ObjectId }>>(),
      ]);

      const userIds = matchedUsers.map((u) => u._id);
      const productIds = matchedProducts.map((p) => p._id);

      const orConditions: Record<string, unknown>[] = [];

      if (/^[a-fA-F0-9]{24}$/.test(search) && mongoose.Types.ObjectId.isValid(search)) {
        orConditions.push({ _id: new mongoose.Types.ObjectId(search) });
      }
      if (userIds.length > 0) {
        orConditions.push({ userId: { $in: userIds } });
      }
      if (productIds.length > 0) {
        orConditions.push({ productId: { $in: productIds } });
      }

      if (orConditions.length === 0) {
        query._id = null;
      } else {
        query.$or = orConditions;
      }
    }

    const [total, ordersRaw] = await Promise.all([
      Order.countDocuments(query),
      Order.find(query)
        .populate('productId', 'title price platform')
        .populate('accountId')
        .populate('userId', '_id email phone fullName balance totalSpent status')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const orders = ordersRaw.map((order: any) => {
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
    console.error('Get admin orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/orders - Hoàn tiền hoặc cập nhật trạng thái đơn hàng (Admin only)
export async function PATCH(request: NextRequest) {
  try {
    await connectDB();
    const token = getTokenFromCookies(request);
    if (!token) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { orderId, action, reason } = body;
    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ success: false, error: 'Mã đơn hàng không hợp lệ' }, { status: 400 });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy đơn hàng' }, { status: 404 });
    }

    if (action === 'refund') {
      if (order.status === 'refunded') {
        return NextResponse.json({ success: false, error: 'Đơn hàng này đã được hoàn tiền trước đó' }, { status: 409 });
      }

      const refundAmount = order.totalPrice;
      const targetUserId = order.userId;

      // Atomic update order status
      const updatedOrder = await Order.findOneAndUpdate(
        { _id: orderId, status: { $ne: 'refunded' } },
        { $set: { status: 'refunded' } },
        { new: true }
      );

      if (!updatedOrder) {
        return NextResponse.json({ success: false, error: 'Đơn hàng đã được hoàn tiền bởi tiến trình khác' }, { status: 409 });
      }

      const updatedUser = await User.findByIdAndUpdate(
        targetUserId,
        { $inc: { balance: refundAmount, totalSpent: -refundAmount } },
        { new: true }
      );

      if (updatedUser) {
        const balanceAfter = updatedUser.balance;
        const balanceBefore = balanceAfter - refundAmount;

        await Transaction.create({
          userId: updatedUser._id,
          type: 'refund',
          amount: refundAmount,
          status: 'completed',
          method: 'wallet',
          description: `Hoàn tiền đơn hàng tài khoản #${orderId.toString().slice(-8).toUpperCase()}${reason ? ` (Lý do: ${reason})` : ''}`,
          relatedOrderId: updatedOrder._id,
          balanceBefore,
          balanceAfter,
        });
      }

      await logAction({
        action: 'refund_order',
        actor: decoded.userId,
        actorRole: 'admin',
        target: 'order',
        targetId: orderId,
        changes: [{ field: 'status', oldValue: order.status, newValue: 'refunded' }],
        status: 'success',
      });

      return NextResponse.json({
        success: true,
        message: `Đã hoàn tiền ${refundAmount.toLocaleString('vi-VN')}đ vào ví khách hàng`,
        data: updatedOrder,
      });
    }

    return NextResponse.json({ success: false, error: 'Hành động không được hỗ trợ' }, { status: 400 });
  } catch (error) {
    console.error('Admin PATCH order error:', error);
    return NextResponse.json({ success: false, error: 'Lỗi khi xử lý đơn hàng' }, { status: 500 });
  }
}

// DELETE /api/admin/orders - Xóa đơn hàng (Admin only)
export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const token = getTokenFromCookies(request);
    if (!token) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('orderId');
    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ success: false, error: 'Mã đơn hàng không hợp lệ' }, { status: 400 });
    }

    const deletedOrder = await Order.findByIdAndDelete(orderId);
    if (!deletedOrder) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy đơn hàng' }, { status: 404 });
    }

    await logAction({
      action: 'delete_order',
      actor: decoded.userId,
      actorRole: 'admin',
      target: 'order',
      targetId: orderId,
      status: 'success',
    });

    return NextResponse.json({ success: true, message: 'Đã xóa đơn hàng thành công' });
  } catch (error) {
    console.error('Admin DELETE order error:', error);
    return NextResponse.json({ success: false, error: 'Lỗi khi xóa đơn hàng' }, { status: 500 });
  }
}
