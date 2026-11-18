import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import ServiceOrder from '@/lib/models/ServiceOrder';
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

    const order = await ServiceOrder.findById(orderId);
    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    if (order.status === 'refunded') {
      return NextResponse.json(
        { success: false, error: 'Đơn hàng đã hoàn tiền, không thể thay đổi trạng thái.' },
        { status: 409 }
      );
    }

    order.status = status;

    if (status === 'processing' && !order.processStartedAt) {
      order.processStartedAt = new Date();
    }

    if (status === 'completed' && !order.processCompletedAt) {
      order.processCompletedAt = new Date();
    }

    if (status === 'failed' && failureReason) {
      order.failureReason = String(failureReason).trim();
    }

    await order.save();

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
