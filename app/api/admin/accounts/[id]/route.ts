import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Account from '@/lib/models/Account';
import { encrypt, decrypt } from '@/lib/encryption';
import { ROLE_POLICIES, Role } from '@/lib/config/permissions';
import { logAdminAction } from '@/lib/admin-logger';
import { syncProductStockAndStatus } from '@/lib/utils/product-sync';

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
      await syncProductStockAndStatus(updated.productId);
    }

    await logAdminAction(request, {
      action: 'update',
      resource: 'account',
      resourceId: id,
      description: `Đã cập nhật thông tin tài khoản kho [${updated.username}].`,
    });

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

    const existingAcc = await Account.findById(id).select('status productId username').lean<any>();
    if (!existingAcc) {
      return NextResponse.json(
        { success: false, error: 'Account not found' },
        { status: 404 }
      );
    }
    if (existingAcc.status === 'sold') {
      return NextResponse.json(
        { success: false, error: 'Không thể xóa tài khoản đã bán cho khách hàng.' },
        { status: 400 }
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
      await syncProductStockAndStatus(deleted.productId);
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
