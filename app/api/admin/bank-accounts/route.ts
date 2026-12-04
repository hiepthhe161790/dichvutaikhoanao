import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import BankAccount from '@/lib/models/BankAccount';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { logAction } from '@/lib/utils/logger';
import { sanitizePlainText } from '@/lib/utils/html';
import { getClientIP } from '@/lib/rate-limiter';

// Helper: verify admin
function requireAdmin(request: NextRequest) {
  const token = getTokenFromCookies(request);
  if (!token) return null;
  const decoded = verifyToken(token) as any;
  if (!decoded || decoded.role !== 'admin') return null;
  return decoded;
}

/**
 * GET /api/admin/bank-accounts
 * Admin only – Returns bank accounts ordered by displayOrder
 */
export async function GET(request: NextRequest) {
  try {
    const admin = requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const all = searchParams.get('all') === 'true';

    const query = all ? {} : { isActive: true };
    const bankAccounts = await BankAccount.find(query)
      .sort({ displayOrder: 1, createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: bankAccounts });
  } catch (error) {
    console.error('Get bank accounts error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch bank accounts' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/bank-accounts
 * Admin only – Create a new bank account
 */
export async function POST(request: NextRequest) {
  try {
    const admin = requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();
    const body = await request.json();
    const { bankCode, bankName, accountNumber, accountName, isActive, displayOrder, note } = body;

    if (!bankCode?.trim() || !bankName?.trim() || !accountNumber?.trim() || !accountName?.trim()) {
      return NextResponse.json(
        { success: false, error: 'bankCode, bankName, accountNumber, accountName are required' },
        { status: 400 }
      );
    }

    const bankAccount = new BankAccount({
      bankCode: bankCode.toLowerCase().trim(),
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      accountName: accountName.trim().toUpperCase(),
      isActive: isActive !== undefined ? isActive : true,
      displayOrder: displayOrder || 0,
      note,
    });

    const saved = await bankAccount.save();
    await logAction({
      action: 'create_bank_account',
      actor: admin.userId,
      actorRole: 'admin',
      target: 'settings',
      targetId: saved._id.toString(),
      ipAddress: getClientIP(request),
      description: `Admin thêm tài khoản ngân hàng nhận tiền [${saved.bankName} - ${saved.accountNumber}]`,
    });
    return NextResponse.json({ success: true, data: saved }, { status: 201 });
  } catch (error) {
    console.error('Create bank account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create bank account' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/bank-accounts
 * Admin only – Update a bank account
 */
export async function PUT(request: NextRequest) {
  try {
    const admin = requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();
    const body = await request.json();
    const { id, bankCode, bankName, accountNumber, accountName, isActive, displayOrder, note } = body;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Valid id is required' },
        { status: 400 }
      );
    }

    const updated = await BankAccount.findByIdAndUpdate(
      id,
      {
        ...(bankCode?.trim() && { bankCode: sanitizePlainText(bankCode, 30).toLowerCase() }),
        ...(bankName?.trim() && { bankName: sanitizePlainText(bankName, 100) }),
        ...(accountNumber?.trim() && { accountNumber: sanitizePlainText(accountNumber, 40) }),
        ...(accountName?.trim() && { accountName: sanitizePlainText(accountName, 100).toUpperCase() }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(displayOrder !== undefined && { displayOrder: Number(displayOrder) || 0 }),
        ...(note !== undefined && { note: sanitizePlainText(note, 250) }),
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Bank account not found' },
        { status: 404 }
      );
    }

    await logAction({
      action: 'update_bank_account',
      actor: admin.userId,
      actorRole: 'admin',
      target: 'settings',
      targetId: id,
      ipAddress: getClientIP(request),
      description: `Admin cập nhật tài khoản ngân hàng [${updated.bankName} - ${updated.accountNumber}]`,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update bank account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update bank account' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/bank-accounts
 * Admin only – Delete a bank account
 */
export async function DELETE(request: NextRequest) {
  try {
    const admin = requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Valid id is required' },
        { status: 400 }
      );
    }

    const deleted = await BankAccount.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Bank account not found' },
        { status: 404 }
      );
    }

    await logAction({
      action: 'delete_bank_account',
      actor: admin.userId,
      actorRole: 'admin',
      target: 'settings',
      targetId: id,
      ipAddress: getClientIP(request),
      description: `Admin xóa tài khoản ngân hàng [${deleted.bankName} - ${deleted.accountNumber}]`,
    });

    return NextResponse.json({ success: true, message: 'Bank account deleted' });
  } catch (error) {
    console.error('Delete bank account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete bank account' },
      { status: 500 }
    );
  }
}
