import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import { verifyPassword, sanitizeUser } from '@/lib/auth';
import { generateToken, setTokenCookie } from '@/lib/jwt';
import { loginLimiter, loginIpLimiter, getClientIP } from '@/lib/rate-limiter';
import { logAction } from '@/lib/utils/logger';

// POST /api/auth/login - Đăng nhập
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body?.rememberMe);

    // Validation & NoSQLi / bcrypt-DoS guard
    if (!password || (!rawEmail && !rawPhone)) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập đầy đủ email/số điện thoại và mật khẩu' },
        { status: 400 }
      );
    }

    if (rawEmail.length > 254 || rawPhone.length > 20 || password.length > 128) {
      return NextResponse.json(
        { success: false, error: 'Email/số điện thoại hoặc mật khẩu không chính xác' },
        { status: 401 }
      );
    }

    // Dual Rate Limit: per-IP (chống password spraying) + per-(IP + identifier) (chống khóa từ xa tài khoản Admin)
    const clientIP = getClientIP(request);
    const identifier = rawEmail || rawPhone;
    const ipLimitKey = `login-ip:${clientIP}`;
    const acctLimitKey = `login-acct:${clientIP}:${identifier}`;

    const [ipAllowed, acctAllowed] = await Promise.all([
      loginIpLimiter.isAllowed(ipLimitKey),
      loginLimiter.isAllowed(acctLimitKey),
    ]);

    if (!ipAllowed || !acctAllowed) {
      const resetSource = !acctAllowed
        ? await loginLimiter.getResetTime(acctLimitKey)
        : await loginIpLimiter.getResetTime(ipLimitKey);
      const resetTime = Math.max(1, Math.ceil((resetSource - Date.now()) / 1000));
      return NextResponse.json(
        {
          success: false,
          error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${resetTime} giây.`,
          retryAfter: resetTime,
        },
        {
          status: 429,
          headers: { 'Retry-After': resetTime.toString() },
        }
      );
    }

    const query = rawEmail ? { email: rawEmail } : { phone: rawPhone };
    const user = await User.findOne(query);

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Email/số điện thoại hoặc mật khẩu không chính xác' },
        { status: 401 }
      );
    }

    // Kiểm tra password TRƯỚC khi kiểm tra trạng thái để tránh dò tài khoản bị khóa/chờ duyệt
    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Email/số điện thoại hoặc mật khẩu không chính xác' },
        { status: 401 }
      );
    }

    // Kiểm tra status user
    if (user.status === 'blocked') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ bộ phận hỗ trợ.' },
        { status: 403 }
      );
    }

    if (user.status === 'pending') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đang chờ kích hoạt' },
        { status: 403 }
      );
    }

    // Đăng nhập thành công -> xóa bộ đếm sai của tài khoản này trên IP hiện tại
    await loginLimiter.reset(acctLimitKey);

    // Cập nhật lastLogin
    user.lastLogin = new Date();
    await user.save();

    // Tạo JWT token với tokenVersion và thời hạn đồng bộ rememberMe
    const token = generateToken(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0,
      },
      rememberMe
    );

    // Lưu token vào HttpOnly cookie (không phơi nhiễm raw token trong body JSON)
    await setTokenCookie(token, rememberMe);

    const sanitizedUser = sanitizeUser(user);

    // Ghi audit log đăng nhập đúng role thực tế
    await logAction({
      action: 'login',
      actor: user._id.toString(),
      actorRole: user.role,
      target: 'user',
      targetId: user._id.toString(),
      ipAddress: clientIP,
      status: 'success',
    });

    return NextResponse.json({
      success: true,
      message: 'Login successful',
      data: sanitizedUser,
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: 'Login failed' },
      { status: 500 }
    );
  }
}
