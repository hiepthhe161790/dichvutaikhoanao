import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import { verifyToken, getTokenFromCookies, generateToken, setTokenCookie } from '@/lib/jwt';
import { verifyPassword, hashPassword, isStrongPassword } from '@/lib/auth';
import { invalidateUserAuthCache } from '@/lib/middleware/auth';
import { logAction } from '@/lib/utils/logger';
import { getClientIP } from '@/lib/rate-limiter';

// POST /api/auth/change-password - Đổi mật khẩu & thu hồi các phiên JWT cũ
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    let token: string | null | undefined = request.headers
      .get('authorization')
      ?.replace('Bearer ', '')
      ?.trim();

    if (!token) {
      token = await getTokenFromCookies();
    }

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const oldPassword = typeof body?.oldPassword === 'string' ? body.oldPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!oldPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng điền đầy đủ thông tin mật khẩu' },
        { status: 400 }
      );
    }

    if (oldPassword.length > 128) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu hiện tại không chính xác' },
        { status: 401 }
      );
    }

    if (!isStrongPassword(newPassword)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Mật khẩu mới phải có từ 8 đến 128 ký tự, bao gồm chữ hoa, chữ thường và chữ số',
        },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu xác nhận không trùng khớp' },
        { status: 400 }
      );
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy thông tin tài khoản' },
        { status: 404 }
      );
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản đang bị khóa hoặc tạm ngưng' },
        { status: 403 }
      );
    }

    if ((user.tokenVersion ?? 0) !== (payload.tokenVersion ?? 0)) {
      return NextResponse.json(
        { success: false, error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' },
        { status: 401 }
      );
    }

    const isOldPasswordValid = await verifyPassword(oldPassword, user.password);
    if (!isOldPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu hiện tại không chính xác' },
        { status: 401 }
      );
    }

    const hashedNewPassword = await hashPassword(newPassword);
    const nextTokenVersion = (user.tokenVersion ?? 0) + 1;

    user.password = hashedNewPassword;
    user.tokenVersion = nextTokenVersion;
    await user.save();

    await invalidateUserAuthCache(user._id.toString());

    // Cấp lại cookie mới cho phiên hiện tại để người dùng không bị văng trên chính trình duyệt đang dùng
    const freshToken = generateToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      tokenVersion: nextTokenVersion,
    });
    await setTokenCookie(freshToken);

    await logAction({
      action: 'update_password',
      actor: user._id.toString(),
      actorRole: user.role,
      target: 'user',
      targetId: user._id.toString(),
      ipAddress: getClientIP(request),
      description: 'Người dùng đổi mật khẩu và thu hồi các phiên đăng nhập cũ',
    });

    return NextResponse.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to change password' },
      { status: 500 }
    );
  }
}
