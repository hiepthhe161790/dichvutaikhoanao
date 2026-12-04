import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import {
  hashPassword,
  isValidEmail,
  isValidPhone,
  isStrongPassword,
  sanitizeUser,
} from '@/lib/auth';
import { generateToken, setTokenCookie } from '@/lib/jwt';
import { registerLimiter, getClientIP } from '@/lib/rate-limiter';
import { sanitizePlainText } from '@/lib/utils/html';

// POST /api/auth/register - Đăng ký tài khoản mới
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    // Kiểm tra giới hạn đăng ký chống spam
    const clientIP = getClientIP(request);
    const limitKey = `register-${clientIP}`;
    const isAllowed = await registerLimiter.isAllowed(limitKey);

    if (!isAllowed) {
      const resetTime = Math.max(
        1,
        Math.ceil(((await registerLimiter.getResetTime(limitKey)) - Date.now()) / 1000)
      );
      return NextResponse.json(
        {
          success: false,
          error: `Tần suất đăng ký quá nhanh. Vui lòng thử lại sau ${resetTime} giây.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': resetTime.toString() },
        }
      );
    }

    const body = await request.json();
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const rawPhone = typeof body?.phone === 'string' ? body.phone.replace(/[\s.-]/g, '').trim() : '';
    const rawNameSource =
      typeof body?.fullName === 'string'
        ? body.fullName
        : typeof body?.username === 'string'
        ? body.username
        : '';
    const cleanFullName = sanitizePlainText(rawNameSource, 80);
    const password = typeof body?.password === 'string' ? body.password : '';
    const confirmPassword =
      body?.confirmPassword !== undefined
        ? typeof body.confirmPassword === 'string'
          ? body.confirmPassword
          : ''
        : password;

    // Validation
    if (!rawEmail || !rawPhone || !cleanFullName || !password) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng điền đầy đủ thông tin bắt buộc' },
        { status: 400 }
      );
    }

    if (rawEmail.length > 254 || !isValidEmail(rawEmail)) {
      return NextResponse.json(
        { success: false, error: 'Định dạng email không hợp lệ' },
        { status: 400 }
      );
    }

    if (!isValidPhone(rawPhone)) {
      return NextResponse.json(
        { success: false, error: 'Số điện thoại không đúng định dạng Việt Nam (10 số)' },
        { status: 400 }
      );
    }

    if (!isStrongPassword(password)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Mật khẩu phải có từ 8 đến 128 ký tự, bao gồm chữ hoa, chữ thường và chữ số',
        },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu xác nhận không trùng khớp' },
        { status: 400 }
      );
    }

    // Kiểm tra user đã tồn tại
    const existingUser = await User.findOne({
      $or: [{ email: rawEmail }, { phone: rawPhone }],
    }).lean<{ email?: string }>();

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error:
            existingUser.email === rawEmail
              ? 'Địa chỉ email này đã được đăng ký'
              : 'Số điện thoại này đã được đăng ký',
        },
        { status: 400 }
      );
    }

    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      email: rawEmail,
      phone: rawPhone,
      fullName: cleanFullName,
      password: hashedPassword,
      role: 'customer',
      status: 'active',
      balance: 0,
      tokenVersion: 0,
    });

    const token = generateToken(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
        tokenVersion: 0,
      },
      false
    );

    await setTokenCookie(token, false);

    const sanitizedUser = sanitizeUser(user);

    return NextResponse.json(
      {
        success: true,
        message: 'Registration successful',
        data: sanitizedUser,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { success: false, error: 'Registration failed' },
      { status: 500 }
    );
  }
}
