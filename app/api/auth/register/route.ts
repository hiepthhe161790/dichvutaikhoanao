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
      const resetTime = Math.ceil(((await registerLimiter.getResetTime(limitKey)) - Date.now()) / 1000);
      return NextResponse.json(
        { 
          success: false, 
          error: `Tần suất đăng ký quá nhanh. Vui lòng thử lại sau ${resetTime} giây.` 
        },
        { 
          status: 429,
          headers: { 'Retry-After': resetTime.toString() }
        }
      );
    }

    const body = await request.json();
    const { email, phone, fullName, password, confirmPassword } = body;

    // Validation
    if (!email || !phone || !fullName || !password) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng điền đầy đủ thông tin bắt buộc' },
        { status: 400 }
      );
    }

    // Validate email format
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, error: 'Định dạng email không hợp lệ' },
        { status: 400 }
      );
    }

    // Validate phone format
    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { success: false, error: 'Số điện thoại không đúng định dạng Việt Nam (10 số)' },
        { status: 400 }
      );
    }

    // Validate password strength
    if (!isStrongPassword(password)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường và chữ số',
        },
        { status: 400 }
      );
    }

    // Kiểm tra password match
    if (password !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu xác nhận không trùng khớp' },
        { status: 400 }
      );
    }

    // Kiểm tra user đã tồn tại
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { phone }],
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error: existingUser.email === email.toLowerCase() ? 'Địa chỉ email này đã được đăng ký' : 'Số điện thoại này đã được đăng ký',
        },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Tạo user mới
    const user = await User.create({
      email: email.toLowerCase(),
      phone,
      fullName,
      password: hashedPassword,
      role: 'customer',
      status: 'active',
      balance: 0,
    });

    // Tạo JWT token
    const token = generateToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    // Lưu token vào cookies
    await setTokenCookie(token);

    const sanitizedUser = sanitizeUser(user);

    return NextResponse.json(
      {
        success: true,
        message: 'Registration successful',
        data: {
          user: sanitizedUser,
          token,
        },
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
