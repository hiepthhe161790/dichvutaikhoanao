import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies, hashPassword, isValidEmail, isValidPhone, sanitizeUser } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { invalidateUserAuthCache } from '@/lib/middleware/auth';
import { sanitizePlainText } from '@/lib/utils/html';
import { logAction } from '@/lib/utils/logger';
import { getClientIP } from '@/lib/rate-limiter';

const VALID_ROLES = new Set(['customer', 'admin', 'seller', 'staff']);
const VALID_STATUSES = new Set(['active', 'blocked', 'pending']);

function normalizeRole(role: unknown): 'customer' | 'admin' | 'seller' | 'staff' | null {
  if (typeof role !== 'string') return null;
  if (role === 'user') return 'customer';
  if (VALID_ROLES.has(role)) return role as 'customer' | 'admin' | 'seller' | 'staff';
  return null;
}

function getAuthenticatedAdmin(request: NextRequest) {
  const headerUserId = request.headers.get('x-user-id');
  const headerRole = request.headers.get('x-user-role');
  const headerEmail = request.headers.get('x-user-email');

  if (headerUserId && headerRole) {
    if (headerRole !== 'admin') {
      return {
        error: NextResponse.json(
          { success: false, error: 'Forbidden - Admin access required' },
          { status: 403 }
        ),
      };
    }
    return {
      admin: {
        userId: headerUserId,
        role: headerRole,
        email: headerEmail || 'admin',
      },
    };
  }

  const token = getTokenFromCookies(request);
  if (!token) {
    return {
      error: NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return {
      error: NextResponse.json({ success: false, error: 'Invalid token' }, { status: 401 }),
    };
  }

  if (decoded.role !== 'admin') {
    return {
      error: NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      ),
    };
  }

  return { admin: decoded };
}

// PUT /api/admin/user/[id] - Cập nhật thông tin người dùng (whitelist + atomic balance adjustment + thu hồi JWT khi đổi quyền/khóa/mật khẩu)
export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = getAuthenticatedAdmin(request);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    await connectDB();
    const body = await request.json();

    const updateSet: Record<string, unknown> = {};
    let shouldRevokeSessions = false;

    if (body.fullName !== undefined) {
      const cleanName = sanitizePlainText(body.fullName, 80);
      if (!cleanName) {
        return NextResponse.json({ success: false, error: 'Invalid fullName' }, { status: 400 });
      }
      updateSet.fullName = cleanName;
    }

    if (body.email !== undefined) {
      const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!normalizedEmail || normalizedEmail.length > 254 || !isValidEmail(normalizedEmail)) {
        return NextResponse.json({ success: false, error: 'Invalid email' }, { status: 400 });
      }
      const existingEmail = await User.findOne({ email: normalizedEmail, _id: { $ne: id } }).lean();
      if (existingEmail) {
        return NextResponse.json({ success: false, error: 'Email already exists' }, { status: 409 });
      }
      updateSet.email = normalizedEmail;
    }

    if (body.phone !== undefined) {
      const normalizedPhone = typeof body.phone === 'string' ? body.phone.replace(/[\s.-]/g, '').trim() : '';
      if (!normalizedPhone || !isValidPhone(normalizedPhone)) {
        return NextResponse.json({ success: false, error: 'Số điện thoại không hợp lệ' }, { status: 400 });
      }
      const existingPhone = await User.findOne({ phone: normalizedPhone, _id: { $ne: id } }).lean();
      if (existingPhone) {
        return NextResponse.json({ success: false, error: 'Phone already exists' }, { status: 409 });
      }
      updateSet.phone = normalizedPhone;
    }

    if (body.avatar !== undefined) {
      if (typeof body.avatar !== 'string') {
        return NextResponse.json({ success: false, error: 'Invalid avatar' }, { status: 400 });
      }
      updateSet.avatar = body.avatar.trim();
    }

    if (body.role !== undefined) {
      const normalizedRole = normalizeRole(body.role);
      if (!normalizedRole) {
        return NextResponse.json({ success: false, error: 'Invalid role' }, { status: 400 });
      }
      if (id === auth.admin.userId && normalizedRole !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Cannot downgrade your own admin role' },
          { status: 400 }
        );
      }
      updateSet.role = normalizedRole;
      shouldRevokeSessions = true;
    }

    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
        return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
      }
      if (id === auth.admin.userId && body.status !== 'active') {
        return NextResponse.json(
          { success: false, error: 'Cannot block your own admin account' },
          { status: 400 }
        );
      }
      updateSet.status = body.status;
      if (body.status !== 'active') {
        shouldRevokeSessions = true;
      }
    }

    if (body.bonusPercentage !== undefined) {
      const bonus = Number(body.bonusPercentage);
      if (!Number.isFinite(bonus) || bonus < 0 || bonus > 100) {
        return NextResponse.json(
          { success: false, error: 'bonusPercentage must be between 0 and 100' },
          { status: 400 }
        );
      }
      updateSet.bonusPercentage = bonus;
    }

    if (body.apiEnabled !== undefined) {
      if (typeof body.apiEnabled !== 'boolean') {
        return NextResponse.json({ success: false, error: 'Invalid apiEnabled' }, { status: 400 });
      }
      updateSet.apiEnabled = body.apiEnabled;
    }

    if (body.password !== undefined && body.password !== '') {
      if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) {
        return NextResponse.json(
          { success: false, error: 'Mật khẩu phải từ 8 đến 128 ký tự' },
          { status: 400 }
        );
      }
      updateSet.password = await hashPassword(body.password);
      shouldRevokeSessions = true;
    }

    // Atomic balance delta adjustment (chống race condition & trừ âm ví)
    let balanceDelta = 0;
    if (body.balanceDelta !== undefined) {
      const parsedDelta = Number(body.balanceDelta);
      if (!Number.isFinite(parsedDelta) || !Number.isInteger(parsedDelta)) {
        return NextResponse.json(
          { success: false, error: 'balanceDelta must be an integer' },
          { status: 400 }
        );
      }
      balanceDelta = parsedDelta;
    }

    if (Object.keys(updateSet).length === 0 && balanceDelta === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid fields provided for update' },
        { status: 400 }
      );
    }

    const existingUser = await User.findById(id).select('role status email balance').lean<{
      role?: string;
      status?: string;
      email?: string;
      balance?: number;
    }>();
    if (!existingUser) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    // Nếu thực chất role không đổi và không đổi pass/khóa, không văng chính Admin khi mở form lưu lại
    if (
      shouldRevokeSessions &&
      id === auth.admin.userId &&
      updateSet.password === undefined &&
      (updateSet.role === undefined || updateSet.role === existingUser.role) &&
      (updateSet.status === undefined || updateSet.status === 'active')
    ) {
      shouldRevokeSessions = false;
    }

    const filter: Record<string, unknown> = { _id: id };
    if (balanceDelta < 0) {
      filter.balance = { $gte: Math.abs(balanceDelta) };
    }

    const incOps: Record<string, number> = {};
    if (balanceDelta !== 0) {
      incOps.balance = balanceDelta;
    }
    if (shouldRevokeSessions) {
      incOps.tokenVersion = 1;
    }

    const updateOps: Record<string, unknown> = {};
    if (Object.keys(updateSet).length > 0) {
      updateOps.$set = updateSet;
    }
    if (Object.keys(incOps).length > 0) {
      updateOps.$inc = incOps;
    }

    const updatedUser = await User.findOneAndUpdate(filter, updateOps, { new: true });
    if (!updatedUser) {
      return NextResponse.json(
        { success: false, error: 'Số dư người dùng không đủ để khấu trừ' },
        { status: 400 }
      );
    }

    await invalidateUserAuthCache(id);

    if (balanceDelta !== 0) {
      const balanceAfter = updatedUser.balance;
      const balanceBefore = balanceAfter - balanceDelta;
      await Transaction.create({
        userId: updatedUser._id,
        type: 'admin_adjust',
        amount: Math.abs(balanceDelta),
        status: 'completed',
        method: 'manual',
        description:
          typeof body.balanceNote === 'string' && body.balanceNote.trim()
            ? sanitizePlainText(body.balanceNote, 240)
            : `Admin (${auth.admin.email}) ${balanceDelta > 0 ? 'cộng' : 'trừ'} số dư ${Math.abs(balanceDelta).toLocaleString('vi-VN')}đ`,
        balanceBefore,
        balanceAfter,
      });
    }

    await logAction({
      action: 'update_user',
      actor: auth.admin.userId,
      actorRole: 'admin',
      target: 'user',
      targetId: id,
      ipAddress: getClientIP(request),
      description: `Admin cập nhật người dùng ${updatedUser.email}${
        balanceDelta !== 0 ? ` (biến động số dư: ${balanceDelta > 0 ? '+' : ''}${balanceDelta}đ)` : ''
      }`,
    });

    return NextResponse.json({ success: true, data: sanitizeUser(updatedUser) });
  } catch (error) {
    console.error('Admin PUT user error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update user' }, { status: 500 });
  }
}

// DELETE /api/admin/user/[id] - Xóa người dùng & xóa cache phiên xác thực
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = getAuthenticatedAdmin(request);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    if (id === auth.admin.userId) {
      return NextResponse.json(
        { success: false, error: 'Cannot delete your own admin account' },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    await invalidateUserAuthCache(id);

    await logAction({
      action: 'delete_user',
      actor: auth.admin.userId,
      actorRole: 'admin',
      target: 'user',
      targetId: id,
      ipAddress: getClientIP(request),
      description: `Admin xóa tài khoản ${user.email}`,
    });

    return NextResponse.json({ success: true, data: sanitizeUser(user) });
  } catch (error) {
    console.error('Admin DELETE user error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete user' }, { status: 500 });
  }
}
