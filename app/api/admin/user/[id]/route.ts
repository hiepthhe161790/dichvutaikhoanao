import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies, hashPassword, isValidEmail, sanitizeUser } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

const VALID_ROLES = new Set(['customer', 'admin', 'seller', 'staff']);
const VALID_STATUSES = new Set(['active', 'blocked', 'pending']);

function normalizeRole(role: unknown): 'customer' | 'admin' | 'seller' | 'staff' | null {
  if (typeof role !== 'string') return null;
  if (role === 'user') return 'customer';
  if (VALID_ROLES.has(role)) return role as 'customer' | 'admin' | 'seller' | 'staff';
  return null;
}

function getAuthenticatedAdmin(request: NextRequest) {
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

// PUT /api/admin/user/[id] - Cập nhật thông tin người dùng (whitelist + atomic balance adjustment)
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

    if (body.fullName !== undefined) {
      if (typeof body.fullName !== 'string' || !body.fullName.trim()) {
        return NextResponse.json({ success: false, error: 'Invalid fullName' }, { status: 400 });
      }
      updateSet.fullName = body.fullName.trim();
    }

    if (body.email !== undefined) {
      const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
        return NextResponse.json({ success: false, error: 'Invalid email' }, { status: 400 });
      }
      const existingEmail = await User.findOne({ email: normalizedEmail, _id: { $ne: id } }).lean();
      if (existingEmail) {
        return NextResponse.json({ success: false, error: 'Email already exists' }, { status: 409 });
      }
      updateSet.email = normalizedEmail;
    }

    if (body.phone !== undefined) {
      if (typeof body.phone !== 'string' || !body.phone.trim()) {
        return NextResponse.json({ success: false, error: 'Invalid phone' }, { status: 400 });
      }
      const normalizedPhone = body.phone.trim();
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
      if (typeof body.password !== 'string' || body.password.length < 6) {
        return NextResponse.json(
          { success: false, error: 'Password must be at least 6 characters' },
          { status: 400 }
        );
      }
      updateSet.password = await hashPassword(body.password);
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

    const filter: Record<string, unknown> = { _id: id };
    if (balanceDelta < 0) {
      filter.balance = { $gte: Math.abs(balanceDelta) };
    }

    const updateOps: Record<string, unknown> = {};
    if (Object.keys(updateSet).length > 0) {
      updateOps.$set = updateSet;
    }
    if (balanceDelta !== 0) {
      updateOps.$inc = { balance: balanceDelta };
    }

    const updatedUser = await User.findOneAndUpdate(filter, updateOps, { new: true });
    if (!updatedUser) {
      const exists = await User.exists({ _id: id });
      if (!exists) {
        return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
      }
      return NextResponse.json(
        { success: false, error: 'Insufficient user balance for deduction' },
        { status: 400 }
      );
    }

    if (balanceDelta !== 0) {
      const balanceAfter = updatedUser.balance;
      const balanceBefore = balanceAfter - balanceDelta;
      await Transaction.create({
        userId: updatedUser._id,
        type: balanceDelta > 0 ? 'deposit' : 'withdraw',
        amount: Math.abs(balanceDelta),
        status: 'completed',
        method: 'manual',
        description:
          typeof body.balanceNote === 'string' && body.balanceNote.trim()
            ? body.balanceNote.trim()
            : `Admin (${auth.admin.email}) điều chỉnh số dư`,
        balanceBefore,
        balanceAfter,
      });
    }

    return NextResponse.json({ success: true, data: sanitizeUser(updatedUser) });
  } catch (error) {
    console.error('Admin PUT user error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update user' }, { status: 500 });
  }
}

// DELETE /api/admin/user/[id] - Xóa người dùng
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

    return NextResponse.json({ success: true, data: sanitizeUser(user) });
  } catch (error) {
    console.error('Admin DELETE user error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete user' }, { status: 500 });
  }
}
