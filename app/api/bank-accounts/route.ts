import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import BankAccount from '@/lib/models/BankAccount';

export const dynamic = 'force-dynamic';

/**
 * GET /api/bank-accounts
 * Public endpoint for customers to retrieve active bank accounts for manual transfer (VietQR)
 */
export async function GET() {
  try {
    await connectDB();

    const bankAccounts = await BankAccount.find({ isActive: true })
      .select('bankCode bankName accountNumber accountName displayOrder')
      .sort({ displayOrder: 1, createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: bankAccounts,
    });
  } catch (error) {
    console.error('Get public bank accounts error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch bank accounts' },
      { status: 500 }
    );
  }
}
