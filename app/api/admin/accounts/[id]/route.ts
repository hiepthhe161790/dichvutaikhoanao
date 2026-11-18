import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Account from '@/lib/models/Account';
import Product from '@/lib/models/Product';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import { encrypt, decrypt } from '@/lib/encryption';
import { ROLE_POLICIES, Role } from '@/lib/config/permissions';
import { logAdminAction } from '@/lib/admin-logger';

// GET /api/admin/accounts/[id] - Xem chi tiết account trong kho (Admin / Staff)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid account ID' },
        { status: 400 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const userId = request.headers.get('x-user-id');
    const role = request.headers.get('x-user-role');

    if (!userId || (role !== 'admin' && role !== 'staff')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }

    const account = (await Account.findById(id).lean()) as any;
    if (!account) {
      return NextResponse.json(
        { success: false, error: 'Account not found' },
        { status: 404 }
      );
    }

    if (account.password) {
      account.password = decrypt(account.password);
    }
    if (account.emailPassword) {
      account.emailPassword = decrypt(account.emailPassword);
    }
    if (account.raw) {
      account.raw = decrypt(account.raw);
    }

    return NextResponse.json({
      success: true,
      data: account,
    });
  } catch (error) {
    console.error('Get admin account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get account' },
      { status: 500 }
    );
  }
}

// PUT /api/admin/accounts/[id] - Cập nhật thông tin account trong kho (mã hóa lại mật khẩu)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid account ID' },
        { status: 400 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const role = request.headers.get('x-user-role');
    if (role !== 'admin' && role !== 'staff') {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (typeof body.username === 'string') updateData.username = body.username.trim();
    if (typeof body.password === 'string' && body.password) updateData.password = encrypt(body.password);
    if (typeof body.email === 'string') updateData.email = body.email.trim();
    if (typeof body.emailPassword === 'string') {
      updateData.emailPassword = body.emailPassword ? encrypt(body.emailPassword) : undefined;
    }
    if (typeof body.phone === 'string') updateData.phone = body.phone.trim();
    if (typeof body.raw === 'string') {
      updateData.raw = body.raw ? encrypt(body.raw) : undefined;
    }
    if (body.status && ['available', 'sold'].includes(body.status)) {
      updateData.status = body.status;
    }

    const updated = (await Account.findByIdAndUpdate(id, { $set: updateData }, { new: true }).lean()) as any;
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Account not found' },
        { status: 404 }
      );
    }

    if (updated.productId) {
      const [availableCount, totalCount, hasActiveExternalMapping] = await Promise.all([
        Account.countDocuments({ productId: updated.productId, status: 'available' }),
        Account.countDocuments({ productId: updated.productId }),
        ProductProviderMapping.exists({ localProductId: updated.productId, isActive: true }),
      ]);

      await Product.findByIdAndUpdate(updated.productId, {
        availableCount,
        accountCount: totalCount,
        status: availableCount > 0 || hasActiveExternalMapping ? 'available' : 'soldout',
      });
    }

    if (updated.password) updated.password = decrypt(updated.password);
    if (updated.emailPassword) updated.emailPassword = decrypt(updated.emailPassword);
    if (updated.raw) updated.raw = decrypt(updated.raw);

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    console.error('Update admin account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update account' },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/accounts/[id] - Xóa đơn lẻ 1 account
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid account ID' },
        { status: 400 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const role = request.headers.get('x-user-role') as Role;
    const policy = ROLE_POLICIES[role];
    if (!policy?.actions?.deleteAccount) {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn không có quyền xóa tài khoản kho.' },
        { status: 403 }
      );
    }

    const deleted = await Account.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Account not found' },
        { status: 404 }
      );
    }

    if (deleted.productId) {
      const [availableCount, totalCount, hasActiveExternalMapping] = await Promise.all([
        Account.countDocuments({ productId: deleted.productId, status: 'available' }),
        Account.countDocuments({ productId: deleted.productId }),
        ProductProviderMapping.exists({ localProductId: deleted.productId, isActive: true }),
      ]);

      await Product.findByIdAndUpdate(deleted.productId, {
        availableCount,
        accountCount: totalCount,
        status: availableCount > 0 || hasActiveExternalMapping ? 'available' : 'soldout',
      });
    }

    await logAdminAction(request, {
      action: 'delete',
      resource: 'account',
      resourceId: id,
      description: `Đã xóa tài khoản lẻ [${deleted.username}] khỏi kho.`,
    });

    return NextResponse.json({
      success: true,
      message: 'Account deleted successfully',
    });
  } catch (error) {
    console.error('Delete admin account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete account' },
      { status: 500 }
    );
  }
}
