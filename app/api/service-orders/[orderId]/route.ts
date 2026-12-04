import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import ServiceOrder from '@/lib/models/ServiceOrder';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import mongoose from 'mongoose';

// GET /api/service-orders/[orderId] - Lấy chi tiết đơn dịch vụ
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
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
    const isAdmin = decoded.role === 'admin' || decoded.role === 'staff';

    const { orderId } = await params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    const order = await ServiceOrder.findById(orderId).populate(
      'userId',
      'email username fullName phone'
    );

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    const ownerId = (order.userId as any)?._id
      ? (order.userId as any)._id.toString()
      : order.userId?.toString();

    if (!isAdmin && ownerId !== userId) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      data: order,
    });
  } catch (error) {
    console.error('Get service order error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch service order' },
      { status: 500 }
    );
  }
}

// PATCH /api/service-orders/[orderId] - Cập nhật trạng thái đơn (Admin only; hoàn tiền phải qua /api/admin/service-orders)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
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
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Admin access required' },
        { status: 403 }
      );
    }

    const { orderId } = await params;
    const body = await request.json();
    const { status, failureReason } = body;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    const allowedStatuses = ['pending', 'processing', 'completed', 'failed', 'cancelled'];
    if (!status || !allowedStatuses.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Trạng thái không hợp lệ (Để hoàn tiền đơn hàng, vui lòng sử dụng API /api/admin/service-orders)',
        },
        { status: 400 }
      );
    }

    const existingOrder = await ServiceOrder.findById(orderId).lean<any>();
    if (!existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    if (
      existingOrder.status === 'refunded' ||
      existingOrder.status === 'cancelled' ||
      existingOrder.status === 'failed' ||
      (existingOrder.refundAmount ?? 0) > 0
    ) {
      return NextResponse.json(
        { success: false, error: 'Đơn hàng đã hủy/thất bại/hoàn tiền, không thể thay đổi trạng thái.' },
        { status: 409 }
      );
    }

    const shouldAutoRefund =
      (status === 'cancelled' || status === 'failed') && existingOrder.paymentStatus === 'paid';
    const numericRefund = shouldAutoRefund ? existingOrder.totalPrice : 0;

    const updateFields: Record<string, any> = { status };
    if (status === 'processing' && !existingOrder.processStartedAt) {
      updateFields.processStartedAt = new Date();
    }
    if (status === 'completed' && !existingOrder.processCompletedAt) {
      updateFields.processCompletedAt = new Date();
    }
    if ((status === 'failed' || status === 'cancelled') && failureReason) {
      updateFields.failureReason = String(failureReason).trim().slice(0, 500);
    }
    if (numericRefund > 0) {
      updateFields.refundAmount = numericRefund;
    }

    const order = await ServiceOrder.findOneAndUpdate(
      {
        _id: orderId,
        status: { $nin: ['refunded', 'cancelled', 'failed'] },
        $or: [{ refundAmount: { $exists: false } }, { refundAmount: { $lte: 0 } }],
      },
      { $set: updateFields },
      { new: true }
    );

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Đơn hàng đã được xử lý bởi tiến trình khác.' },
        { status: 409 }
      );
    }

    if (numericRefund > 0) {
      const updatedUser = await User.findByIdAndUpdate(
        order.userId,
        [
          {
            $set: {
              balance: { $add: ['$balance', numericRefund] },
              totalSpent: { $max: [0, { $subtract: ['$totalSpent', numericRefund] }] },
            },
          },
        ],
        { new: true }
      );

      if (updatedUser) {
        const balanceAfter = updatedUser.balance;
        const balanceBefore = balanceAfter - numericRefund;

        await Transaction.create({
          userId: updatedUser._id,
          type: 'refund',
          amount: numericRefund,
          status: 'completed',
          method: 'wallet',
          description: `Hoàn tiền tự động đơn dịch vụ #${order._id.toString().slice(-6).toUpperCase()} (${status === 'cancelled' ? 'Đơn bị hủy' : 'Đơn thất bại'})`,
          relatedOrderId: order._id,
          relatedModel: 'ServiceOrder',
          balanceBefore,
          balanceAfter,
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: order,
      message: 'Order updated successfully',
    });
  } catch (error) {
    console.error('Update service order error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update service order' },
      { status: 500 }
    );
  }
}
