import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Order from '@/lib/models/Order';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { Types } from 'mongoose';
import { decrypt } from '@/lib/encryption';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      );
    }

    await connectDB();

    const { orderId } = await params;

    if (!Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    const order = (await Order.findById(orderId)
      .populate('productId', 'title price platform description')
      .populate('userId', 'email username phone fullName balance totalPurchased totalSpent status createdAt')
      .lean()) as any;

    if (!order) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId?.toString();
    const headerRole = request.headers.get('x-user-role');
    const isAdmin = (headerRole || decoded.role) === 'admin';

    if (!isAdmin && ownerId !== decoded.userId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Khách hàng chỉ được xem thông tin đăng nhập khi đơn ở trạng thái completed; đơn đã hoàn tiền/hủy sẽ ẩn thông tin nhạy cảm
    if (!isAdmin && order.status !== 'completed') {
      delete order.account;
      order.accounts = [];
      return NextResponse.json(order);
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

    return NextResponse.json(order);
  } catch (error) {
    console.error('Error fetching order:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
