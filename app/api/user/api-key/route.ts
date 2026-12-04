import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import { verifyToken, getTokenFromCookies } from '@/lib/jwt';
import { apiKeyLimiter } from '@/lib/rate-limiter';
import { logAction } from '@/lib/utils/logger';
import { getClientIP } from '@/lib/rate-limiter';
import crypto from 'crypto';

const generateApiKey = () => {
  return 'sk_live_' + crypto.randomBytes(32).toString('hex');
};

const hashApiKey = (key: string): string => {
  return crypto.createHash('sha256').update(key).digest('hex');
};

// GET /api/user/api-key - Lấy trạng thái API key hiện tại (nếu có)
export async function GET(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    let token: string | null | undefined = request.headers.get('authorization')?.replace('Bearer ', '')?.trim();
    if (!token) token = await getTokenFromCookies();
    if (!token) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const payload = verifyToken(token);
    if (!payload) return NextResponse.json({ success: false, error: 'Invalid or expired token' }, { status: 401 });

    const user = await User.findById(payload.userId).select('+apiKey');
    if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });

    if ((user.tokenVersion ?? 0) !== (payload.tokenVersion ?? 0)) {
      return NextResponse.json({ success: false, error: 'Phiên đăng nhập đã hết hạn' }, { status: 401 });
    }

    if (user.status !== 'active') {
      return NextResponse.json({ success: false, error: 'Tài khoản không hoạt động' }, { status: 403 });
    }

    return NextResponse.json({
      success: true,
      apiKey: user.apiKey ? 'sk_live_********************************' : null,
      apiEnabled: user.apiEnabled,
    });
  } catch (error) {
    console.error('Get API key error:', error);
    return NextResponse.json({ success: false, error: 'Failed to get API key' }, { status: 500 });
  }
}

// POST /api/user/api-key - Tạo mới hoặc reset API key
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    let token: string | null | undefined = request.headers.get('authorization')?.replace('Bearer ', '')?.trim();
    if (!token) token = await getTokenFromCookies();
    if (!token) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const payload = verifyToken(token);
    if (!payload) return NextResponse.json({ success: false, error: 'Invalid or expired token' }, { status: 401 });

    const allowed = await apiKeyLimiter.isAllowed(`apikey-rotate:${payload.userId}`);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Bạn đã tạo lại API Key quá nhiều lần. Vui lòng thử lại sau 15 phút.' },
        { status: 429 }
      );
    }

    const user = await User.findById(payload.userId);
    if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });

    if ((user.tokenVersion ?? 0) !== (payload.tokenVersion ?? 0)) {
      return NextResponse.json({ success: false, error: 'Phiên đăng nhập đã hết hạn' }, { status: 401 });
    }

    if (user.status !== 'active') {
      return NextResponse.json({ success: false, error: 'Tài khoản của bạn đang bị khóa hoặc tạm ngưng' }, { status: 403 });
    }

    const newApiKey = generateApiKey();
    user.apiKey = hashApiKey(newApiKey);

    if (user.apiEnabled === undefined) {
      user.apiEnabled = true;
    }

    await user.save();

    await logAction({
      action: 'update_api_key',
      actor: user._id.toString(),
      actorRole: user.role,
      target: 'user',
      targetId: user._id.toString(),
      ipAddress: getClientIP(request),
      description: 'Người dùng khởi tạo / cấp lại API Key tích hợp',
    });

    return NextResponse.json({
      success: true,
      message: 'API Key generated successfully',
      apiKey: newApiKey,
      apiEnabled: user.apiEnabled,
    });
  } catch (error) {
    console.error('Generate API key error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate API key' }, { status: 500 });
  }
}
