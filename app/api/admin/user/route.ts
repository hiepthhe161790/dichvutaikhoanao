import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies, hashPassword, isValidEmail, isValidPhone, sanitizeUser } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { sanitizePlainText } from '@/lib/utils/html';
import { logAction } from '@/lib/utils/logger';
import { getClientIP } from '@/lib/rate-limiter';

const VALID_ROLES = new Set(['customer', 'admin', 'seller', 'staff']);
const VALID_STATUSES = new Set(['active', 'blocked', 'pending']);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeRole(role: unknown): 'customer' | 'admin' | 'seller' | 'staff' | null {
  if (typeof role !== 'string') return null;
  if (role === 'user') return 'customer';
  if (VALID_ROLES.has(role)) return role as 'customer' | 'admin' | 'seller' | 'staff';
  return null;
}

function verifyAdminRequest(request: NextRequest) {
  const token = getTokenFromCookies(request);
  if (!token) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return NextResponse.json({ success: false, error: 'Invalid token' }, { status: 401 });
  }

  if (decoded.role !== 'admin') {
    return NextResponse.json(
      { success: false, error: 'Forbidden - Admin access required' },
      { status: 403 }
    );
  }

  return null;
}

// GET /api/admin/user - Lấy danh sách người dùng (admin only)
export async function GET(request: NextRequest) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;
    const search = (searchParams.get('search') || '').trim();
    const role = (searchParams.get('role') || '').trim();
    const status = (searchParams.get('status') || '').trim();

    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};
    if (search) {
      const safeRegex = escapeRegex(search);
      query.$or = [
        { email: { $regex: safeRegex, $options: 'i' } },
        { fullName: { $regex: safeRegex, $options: 'i' } },
        { phone: { $regex: safeRegex, $options: 'i' } },
      ];
    }
    if (role) {
      const normalized = normalizeRole(role);
      if (normalized) query.role = normalized;
    }
    if (status && VALID_STATUSES.has(status)) {
      query.status = status;
    }

    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query, {
        _id: 1,
        email: 1,
        avatar: 1,
        role: 1,
        status: 1,
        balance: 1,
        bonusPercentage: 1,
        phone: 1,
        fullName: 1,
        totalPurchased: 1,
        totalSpent: 1,
        apiEnabled: 1,
        createdAt: 1,
        updatedAt: 1,
        lastLogin: 1,
      })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Admin GET users error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch users' }, { status: 500 });
  }
}

// POST /api/admin/user - Tạo mới người dùng (admin only)
export async function POST(request: NextRequest) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    await connectDB();
    const body = await request.json();

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const fullName = sanitizePlainText(body.fullName, 80);
    const rawPassword = typeof body.password === 'string' ? body.password : '';
    const hasCustomPhone = typeof body.phone === 'string' && body.phone.trim().length > 0;
    const phone = hasCustomPhone
      ? body.phone.replace(/[\s.-]/g, '').trim()
      : `09${Date.now().toString().slice(-8)}`;

    if (!email || email.length > 254 || !isValidEmail(email)) {
      return NextResponse.json({ success: false, error: 'Địa chỉ email không hợp lệ' }, { status: 400 });
    }

    if (hasCustomPhone && !isValidPhone(phone)) {
      return NextResponse.json({ success: false, error: 'Số điện thoại không đúng định dạng Việt Nam' }, { status: 400 });
    }

    if (!fullName) {
      return NextResponse.json({ success: false, error: 'Vui lòng nhập họ tên hợp lệ' }, { status: 400 });
    }

    if (!rawPassword || rawPassword.length < 8 || rawPassword.length > 128) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu phải từ 8 đến 128 ký tự' },
        { status: 400 }
      );
    }

    const role = body.role !== undefined ? normalizeRole(body.role) : 'customer';
    if (!role) {
      return NextResponse.json({ success: false, error: 'Invalid role' }, { status: 400 });
    }

    const status = body.status !== undefined ? body.status : 'active';
    if (typeof status !== 'string' || !VALID_STATUSES.has(status)) {
      return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
    }

    const bonusPercentage =
      body.bonusPercentage !== undefined ? Number(body.bonusPercentage) : 0;
    if (!Number.isFinite(bonusPercentage) || bonusPercentage < 0 || bonusPercentage > 100) {
      return NextResponse.json(
        { success: false, error: 'bonusPercentage must be between 0 and 100' },
        { status: 400 }
      );
    }

    const balance = body.balance !== undefined ? Number(body.balance) : 0;
    if (!Number.isFinite(balance) || balance < 0) {
      return NextResponse.json(
        { success: false, error: 'balance must be a non-negative number' },
        { status: 400 }
      );
    }

    const existing = await User.findOne({ $or: [{ email }, { phone }] }).lean();
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Email or phone already exists' },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(rawPassword);

    const user = new User({
      email,
      phone,
      fullName,
      password: hashedPassword,
      role,
      status,
      balance: Math.floor(balance),
      bonusPercentage,
      avatar: typeof body.avatar === 'string' && body.avatar.trim() ? body.avatar.trim() : undefined,
      apiEnabled: typeof body.apiEnabled === 'boolean' ? body.apiEnabled : true,
    });

    await user.save();

    const initialBalance = Math.floor(balance);
    if (initialBalance > 0) {
      await Transaction.create({
        userId: user._id,
        type: 'admin_adjust',
        amount: initialBalance,
        status: 'completed',
        method: 'manual',
        description: 'Số dư khởi tạo khi Admin tạo tài khoản',
        balanceBefore: 0,
        balanceAfter: initialBalance,
      });
    }

    const adminActorId = request.headers.get('x-user-id') || '';
    await logAction({
      action: 'create_user',
      actor: adminActorId,
      actorRole: 'admin',
      target: 'user',
      targetId: user._id.toString(),
      ipAddress: getClientIP(request),
      description: `Admin tạo mới người dùng ${user.email} (role=${user.role}, balance=${initialBalance}đ)`,
    });

    return NextResponse.json({ success: true, data: sanitizeUser(user) }, { status: 201 });
  } catch (error) {
    console.error('Admin POST user error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create user' }, { status: 500 });
  }
}
