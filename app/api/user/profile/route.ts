import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import Invoice from '@/lib/models/Invoice';
import CardDeposit from '@/lib/models/CardDeposit';
import Order from '@/lib/models/Order';
import ServiceOrder from '@/lib/models/ServiceOrder';
import { verifyToken, getTokenFromCookies } from '@/lib/jwt';
import { sanitizePlainText } from '@/lib/utils/html';
import { invalidateUserAuthCache } from '@/lib/middleware/auth';

async function computeUserFinancialStats(userId: any) {
  const [orderAgg, serviceOrderAgg, bankDeposits, cardDeposits] = await Promise.all([
    Order.aggregate([
      { $match: { userId, status: 'completed' } },
      { $group: { _id: null, count: { $sum: 1 }, totalSpent: { $sum: '$totalPrice' } } },
    ]),
    ServiceOrder.aggregate([
      { $match: { userId, status: { $in: ['pending', 'processing', 'completed'] }, paymentStatus: 'paid' } },
      { $group: { _id: null, count: { $sum: 1 }, totalSpent: { $sum: '$totalPrice' } } },
    ]),
    Invoice.aggregate([
      { $match: { userId: userId.toString(), status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    CardDeposit.aggregate([
      { $match: { userId, status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$actualAmount' } } },
    ]),
  ]);

  const totalPurchased = (orderAgg[0]?.count || 0) + (serviceOrderAgg[0]?.count || 0);
  const totalSpent = (orderAgg[0]?.totalSpent || 0) + (serviceOrderAgg[0]?.totalSpent || 0);
  const totalDeposited = (bankDeposits[0]?.total || 0) + (cardDeposits[0]?.total || 0);

  return { totalPurchased, totalSpent, totalDeposited };
}

// GET /api/user/profile - Lấy thông tin profile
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

    // Lấy user từ database
    const user = await User.findById(payload.userId).select('-password');
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'User is inactive or blocked' },
        { status: 403 }
      );
    }

    const { totalPurchased, totalSpent, totalDeposited } = await computeUserFinancialStats(user._id);

    return NextResponse.json({
      success: true,
      data: {
        _id: user._id,
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        username: user.email.split('@')[0],
        role: user.role,
        status: user.status,
        balance: user.balance,
        totalPurchased,
        totalSpent,
        totalDeposited,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastLogin: user.lastLogin,
      },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get profile' },
      { status: 500 }
    );
  }
}

// PUT /api/user/profile - Cập nhật profile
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

    // Validation
    if (!cleanFullName || !cleanPhone || !cleanEmail) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng điền đầy đủ họ tên, số điện thoại và email' },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (cleanEmail.length > 254 || !emailRegex.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: 'Định dạng email không hợp lệ' },
        { status: 400 }
      );
    }

    // Validate phone format (Vietnam phone number)
    const phoneRegex = /^(\+84|84|0)(3|5|7|8|9|1[2689])[0-9]{8}$/;
    if (!phoneRegex.test(cleanPhone)) {
      return NextResponse.json(
        { success: false, error: 'Số điện thoại không đúng định dạng Việt Nam (10 số)' },
        { status: 400 }
      );
    }

    // Lấy user từ database
    const user = await User.findById(payload.userId);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy thông tin tài khoản' },
        { status: 404 }
      );
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đang bị khóa hoặc tạm ngưng' },
        { status: 403 }
      );
    }

    // Kiểm tra trùng email hoặc SĐT với người dùng khác
    const duplicateUser = await User.findOne({
      _id: { $ne: user._id },
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    }).lean<{ email?: string }>();
    if (duplicateUser) {
      return NextResponse.json(
        {
          success: false,
          error: duplicateUser.email === cleanEmail
            ? 'Địa chỉ email này đã được sử dụng bởi tài khoản khác'
            : 'Số điện thoại này đã được sử dụng bởi tài khoản khác',
        },
        { status: 400 }
      );
    }

    const emailChanged = user.email !== cleanEmail;

    // Cập nhật thông tin
    user.fullName = cleanFullName;
    user.phone = cleanPhone;
    user.email = cleanEmail;
    await user.save();

    if (emailChanged) {
      await invalidateUserAuthCache(user._id.toString());
    }

    const { totalPurchased, totalSpent, totalDeposited } = await computeUserFinancialStats(user._id);

    return NextResponse.json({
      success: true,
      message: 'Cập nhật hồ sơ thành công',
      data: {
        _id: user._id,
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        username: user.email.split('@')[0],
        role: user.role,
        status: user.status,
        balance: user.balance,
        totalPurchased,
        totalSpent,
        totalDeposited,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastLogin: user.lastLogin,
      },
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể cập nhật thông tin hồ sơ. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
