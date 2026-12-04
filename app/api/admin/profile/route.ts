import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import Order from '@/lib/models/Order';
import ServiceOrder from '@/lib/models/ServiceOrder';
import { verifyToken, getTokenFromCookies } from '@/lib/jwt';
import { sanitizePlainText } from '@/lib/utils/html';
import { invalidateUserAuthCache } from '@/lib/middleware/auth';

// GET /api/admin/profile - Lấy thông tin profile admin
export async function GET(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    // Lấy token từ header hoặc cookies
    let token: string | null | undefined = request.headers
      .get('authorization')
      ?.replace('Bearer ', '');

    if (!token) {
      token = await getTokenFromCookies();
    }

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Xác thực token
    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    // Lấy user từ database và kiểm tra role admin
    const user = await User.findById(payload.userId).select('-password');
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    if (user.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Access denied. Admin role required.' },
        { status: 403 }
      );
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Thống kê tổng quan thực tế cho admin (không dùng mock, sửa đúng trường $totalPrice)
    const [
      totalUsers,
      activeUsers,
      totalAccountOrders,
      totalServiceOrders,
      pendingAccountOrders,
      pendingServiceOrders,
      todayOrderRev,
      todayServiceRev,
      totalOrderRev,
      totalServiceRev,
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      User.countDocuments({ role: { $ne: 'admin' }, status: 'active' }),
      Order.countDocuments(),
      ServiceOrder.countDocuments(),
      Order.countDocuments({ status: 'pending' }),
      ServiceOrder.countDocuments({ status: { $in: ['pending', 'processing'] } }),
      Order.aggregate([
        { $match: { createdAt: { $gte: todayStart }, status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      ServiceOrder.aggregate([
        {
          $match: {
            createdAt: { $gte: todayStart },
            paymentStatus: 'paid',
            status: { $in: ['pending', 'processing', 'completed'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      Order.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      ServiceOrder.aggregate([
        {
          $match: {
            paymentStatus: 'paid',
            status: { $in: ['pending', 'processing', 'completed'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
    ]);

    const totalOrders = totalAccountOrders + totalServiceOrders;
    const pendingOrders = pendingAccountOrders + pendingServiceOrders;
    const todayRevenueAmount = (todayOrderRev[0]?.total || 0) + (todayServiceRev[0]?.total || 0);
    const totalRevenueAmount = (totalOrderRev[0]?.total || 0) + (totalServiceRev[0]?.total || 0);

    return NextResponse.json({
      success: true,
      data: {
        _id: user._id,
        username: user.email.split('@')[0],
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        permissions: ['users.manage', 'orders.manage', 'products.manage', 'settings.manage'],
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
        stats: {
          totalUsers,
          totalOrders,
          totalRevenue: totalRevenueAmount,
          pendingOrders,
          todayRevenue: todayRevenueAmount,
          activeUsers,
        },
      },
    });
  } catch (error) {
    console.error('Get admin profile error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get admin profile' },
      { status: 500 }
    );
  }
}

// PUT /api/admin/profile - Cập nhật profile admin
export async function PUT(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    // Lấy token từ header hoặc cookies
    let token: string | null | undefined = request.headers
      .get('authorization')
      ?.replace('Bearer ', '');

    if (!token) {
      token = await getTokenFromCookies();
    }

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Xác thực token
    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const cleanFullName = sanitizePlainText(body?.fullName, 80);
    const cleanPhone = typeof body?.phone === 'string' ? body.phone.replace(/[\s.-]/g, '').trim() : '';
    const cleanEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!cleanFullName || !cleanPhone || !cleanEmail) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (cleanEmail.length > 254 || !emailRegex.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: 'Invalid email format' },
        { status: 400 }
      );
    }

    const phoneRegex = /^(\+84|84|0)(3|5|7|8|9|1[2689])[0-9]{8}$/;
    if (!phoneRegex.test(cleanPhone)) {
      return NextResponse.json(
        { success: false, error: 'Invalid phone number format' },
        { status: 400 }
      );
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    if (user.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Access denied. Admin role required.' },
        { status: 403 }
      );
    }

    const duplicate = await User.findOne({
      _id: { $ne: user._id },
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    }).lean();
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: 'Email hoặc số điện thoại đã tồn tại trên tài khoản khác' },
        { status: 409 }
      );
    }

    user.fullName = cleanFullName;
    user.phone = cleanPhone;
    user.email = cleanEmail;
    await user.save();

    await invalidateUserAuthCache(user._id.toString());

    return NextResponse.json({
      success: true,
      message: 'Admin profile updated successfully',
      data: {
        _id: user._id,
        username: user.email.split('@')[0],
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        permissions: ['users.manage', 'orders.manage', 'products.manage', 'settings.manage'],
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
      },
    });
  } catch (error) {
    console.error('Update admin profile error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update admin profile' },
      { status: 500 }
    );
  }
}