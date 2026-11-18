import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import { forgotPasswordLimiter, getClientIP } from '@/lib/rate-limiter';

const MAX_OTP_ATTEMPTS = 5;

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
    const { email, code } = body;

    if (!email || typeof email !== 'string' || !code || typeof code !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Thiếu thông tin yêu cầu' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const clientIP = getClientIP(request);

    const isAllowed = await forgotPasswordLimiter.isAllowed(`forgot-verify:${clientIP}:${normalizedEmail}`);
    if (!isAllowed) {
      return NextResponse.json(
        { success: false, error: 'Thao tác quá nhiều lần. Vui lòng thử lại sau 15 phút.' },
        { status: 429 }
      );
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetPasswordCode +resetPasswordExpires +resetPasswordAttempts'
    );

    if (!user || !user.resetPasswordCode || !user.resetPasswordExpires) {
      return NextResponse.json(
        { success: false, error: 'Mã xác nhận không chính xác hoặc đã hết hạn' },
        { status: 400 }
      );
    }

    if (new Date() > user.resetPasswordExpires) {
      await User.findByIdAndUpdate(user._id, {
        $unset: { resetPasswordCode: 1, resetPasswordExpires: 1 },
        $set: { resetPasswordAttempts: 0 },
      });
      return NextResponse.json(
        { success: false, error: 'Mã xác nhận đã hết hạn' },
        { status: 400 }
      );
    }

    if ((user.resetPasswordAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      await User.findByIdAndUpdate(user._id, {
        $unset: { resetPasswordCode: 1, resetPasswordExpires: 1 },
        $set: { resetPasswordAttempts: 0 },
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Mã xác nhận đã bị hủy do nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.',
        },
        { status: 400 }
      );
    }

    const hashedInputCode = crypto
      .createHash('sha256')
      .update(code.trim())
      .digest('hex');

    const storedBuf = Buffer.from(user.resetPasswordCode, 'utf8');
    const inputBuf = Buffer.from(hashedInputCode, 'utf8');
    const isCodeMatch =
      storedBuf.byteLength === inputBuf.byteLength &&
      crypto.timingSafeEqual(storedBuf, inputBuf);

    if (!isCodeMatch) {
      const nextAttempts = (user.resetPasswordAttempts || 0) + 1;
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        await User.findByIdAndUpdate(user._id, {
          $unset: { resetPasswordCode: 1, resetPasswordExpires: 1 },
          $set: { resetPasswordAttempts: 0 },
        });
        return NextResponse.json(
          {
            success: false,
            error: 'Mã xác nhận đã bị hủy do nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.',
          },
          { status: 400 }
        );
      }

      await User.findByIdAndUpdate(user._id, {
        $inc: { resetPasswordAttempts: 1 },
      });

      return NextResponse.json(
        {
          success: false,
          error: `Mã xác nhận không chính xác (còn ${MAX_OTP_ATTEMPTS - nextAttempts} lần thử)`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Mã xác nhận hợp lệ.',
    });
  } catch (error) {
    console.error('Verify reset code error:', error);
    return NextResponse.json(
      { success: false, error: 'Đã xảy ra lỗi hệ thống' },
      { status: 500 }
    );
  }
}
