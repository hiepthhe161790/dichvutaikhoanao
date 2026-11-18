import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Account from '@/lib/models/Account';
import Order from '@/lib/models/Order';
import { decrypt } from '@/lib/encryption';

// GET /api/accounts/[id] - Lấy chi tiết account (chỉ sau khi mua hoặc Admin)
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
    const userRole = request.headers.get('x-user-role');

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const account = (await Account.findById(id).lean()) as any;
    if (!account) {
      return NextResponse.json(
        { success: false, error: 'Account not found' },
        { status: 404 }
      );
    }

    const isAdmin = userRole === 'admin' || userRole === 'staff';
    const isDirectBuyer =
      account.status === 'sold' && account.soldTo && account.soldTo.toString() === userId;

    if (!isAdmin && !isDirectBuyer) {
      const order = await Order.exists({
        accountId: account._id,
        userId,
        status: 'completed',
      });

      if (!order) {
        return NextResponse.json(
          { success: false, error: 'You do not own this account' },
          { status: 403 }
        );
      }
    }

    account.password = decrypt(account.password);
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
    console.error('Get account error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get account' },
      { status: 500 }
    );
  }
}
