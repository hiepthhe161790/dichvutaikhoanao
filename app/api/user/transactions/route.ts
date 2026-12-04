import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

const VALID_TYPES = new Set(['deposit', 'withdraw', 'purchase', 'refund', 'admin_adjust']);
const VALID_STATUSES = new Set(['pending', 'completed', 'failed']);

// GET /api/user/transactions - Lịch sử biến động số dư ví của người dùng
export async function GET(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    let userId = request.headers.get('x-user-id');
    if (!userId) {
      const token = getTokenFromCookies(request);
      const decoded = token ? verifyToken(token) : null;
      userId = decoded?.userId || null;
    }

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type')?.trim() || '';
    const status = searchParams.get('status')?.trim() || '';
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '15', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 15;

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const query: Record<string, unknown> = { userId: userObjectId };
    if (type && VALID_TYPES.has(type)) {
      query.type = type;
    }
    if (status && VALID_STATUSES.has(status)) {
      query.status = status;
    }

    const [total, transactions, summaryAgg] = await Promise.all([
      Transaction.countDocuments(query),
      Transaction.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Transaction.aggregate([
        { $match: { userId: userObjectId, status: 'completed' } },
        {
          $project: {
            delta: { $subtract: ['$balanceAfter', '$balanceBefore'] },
          },
        },
        {
          $group: {
            _id: null,
            totalIn: {
              $sum: { $cond: [{ $gt: ['$delta', 0] }, '$delta', 0] },
            },
            totalOut: {
              $sum: { $cond: [{ $lt: ['$delta', 0] }, { $abs: '$delta' }, 0] },
            },
          },
        },
      ]),
    ]);

    return NextResponse.json({
      success: true,
      data: transactions,
      summary: {
        totalIn: summaryAgg[0]?.totalIn || 0,
        totalOut: summaryAgg[0]?.totalOut || 0,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('Get user transactions error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải lịch sử biến động số dư' },
      { status: 500 }
    );
  }
}
