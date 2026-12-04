import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import { hashPassword, isStrongPassword } from '@/lib/auth';
import { forgotPasswordLimiter, getClientIP } from '@/lib/rate-limiter';
import { invalidateUserAuthCache } from '@/lib/middleware/auth';
import { logAction } from '@/lib/utils/logger';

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
    const { email, code, newPassword } = body;

    if (
      !email ||
      typeof email !== 'string' ||
      !code ||
      typeof code !== 'string' ||
      !newPassword ||
      typeof newPassword !== 'string'
    ) {
      return NextResponse.json(
        { success: false, error: 'Thiếu thông tin yêu cầu' },
        { status: 400 }
      );
    }

    if (!isStrongPassword(newPassword)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường và chữ số',
        },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const clientIP = getClientIP(request);

    const isAllowed = await forgotPasswordLimiter.isAllowed(`forgot-reset:${clientIP}:${normalizedEmail}`);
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
        { success: false, error: 'Yêu cầu không hợp lệ hoặc mã xác nhận đã hết hạn' },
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
        { success: false, error: 'Yêu cầu không hợp lệ hoặc mã xác nhận sai' },
        { status: 400 }
      );
    }

    const hashedNewPassword = await hashPassword(newPassword);

    await User.findByIdAndUpdate(user._id, {
      $set: {
        password: hashedNewPassword,
        resetPasswordAttempts: 0,
      },
      $inc: {
        tokenVersion: 1,
      },
      $unset: {
        resetPasswordCode: 1,
        resetPasswordExpires: 1,
      },
    });

    await invalidateUserAuthCache(user._id.toString());

    await logAction({
      action: 'update_reset_password',
      actor: user._id.toString(),
      actorRole: user.role,
      target: 'user',
      targetId: user._id.toString(),
      ipAddress: clientIP,
      description: 'Đặt lại mật khẩu qua OTP email và thu hồi các phiên JWT cũ',
    });

    return NextResponse.json({
      success: true,
      message: 'Đặt lại mật khẩu thành công.',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể đặt lại mật khẩu. Vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}
