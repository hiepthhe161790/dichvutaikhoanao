import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Invoice from '@/lib/models/Invoice';
import CardDeposit from '@/lib/models/CardDeposit';
import User from '@/lib/models/User';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

// GET /api/admin/reports - Lấy dữ liệu báo cáo
export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }

    if (decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawMonth = Number.parseInt(searchParams.get('month') || String(new Date().getMonth() + 1), 10);
    const rawYear = Number.parseInt(searchParams.get('year') || String(new Date().getFullYear()), 10);
    const month = Number.isFinite(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : new Date().getMonth() + 1;
    const year = Number.isFinite(rawYear) && rawYear >= 2020 && rawYear <= 2100 ? rawYear : new Date().getFullYear();

    await connectDB();

    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year + 1, 0, 1);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 1);

    const [yearlyRevenueAgg, yearlyCardRevenueAgg, monthStatsAgg, monthCardStatsAgg, topUsers] = await Promise.all([
      Invoice.aggregate([
        {
          $match: {
            status: 'completed',
            createdAt: { $gte: yearStart, $lt: yearEnd },
          },
        },
        {
          $group: {
            _id: { $month: '$createdAt' },
            total: { $sum: '$amount' },
          },
        },
      ]),
      CardDeposit.aggregate([
        {
          $match: {
            status: 'completed',
            createdAt: { $gte: yearStart, $lt: yearEnd },
          },
        },
        {
          $group: {
            _id: { $month: '$createdAt' },
            total: { $sum: { $ifNull: ['$actualAmount', 0] } },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate, $lt: endDate },
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: { $ifNull: ['$amount', 0] } },
            totalBonus: { $sum: { $ifNull: ['$bonus', 0] } },
          },
        },
      ]),
      CardDeposit.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate, $lt: endDate },
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: { $ifNull: ['$actualAmount', 0] } },
          },
        },
      ]),
      User.find()
        .sort({ balance: -1 })
        .limit(10)
        .select('_id email fullName balance role createdAt totalSpent totalPurchased')
        .lean(),
    ]);

    const revenueByMonth = new Map<number, number>(
      yearlyRevenueAgg.map((item: { _id: number; total: number }) => [item._id, item.total])
    );
    for (const cardItem of yearlyCardRevenueAgg as Array<{ _id: number; total: number }>) {
      revenueByMonth.set(cardItem._id, (revenueByMonth.get(cardItem._id) || 0) + (cardItem.total || 0));
    }

    const monthlyData = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      return {
        month: `T${m}`,
        revenue: Math.floor(revenueByMonth.get(m) || 0),
      };
    });

    const colors: Record<string, string> = {
      completed: '#10b981',
      pending: '#f59e0b',
      failed: '#ef4444',
      expired: '#6b7280',
    };

    let totalInvoices = 0;
    let completedCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let totalRevenue = 0;
    let totalBonus = 0;

    const transactionsByType = monthStatsAgg.map((t: { _id: string; count: number; totalAmount: number; totalBonus: number }) => {
      const statusKey = t._id || 'unknown';
      totalInvoices += t.count;
      if (statusKey === 'completed') {
        completedCount = t.count;
        totalRevenue = t.totalAmount;
        totalBonus = t.totalBonus;
      } else if (statusKey === 'pending') {
        pendingCount = t.count;
      } else if (statusKey === 'failed') {
        failedCount = t.count;
      }

      return {
        name: statusKey.charAt(0).toUpperCase() + statusKey.slice(1),
        value: t.count,
        color: colors[statusKey] || '#6b7280',
      };
    });

    for (const c of monthCardStatsAgg as Array<{ _id: string; count: number; totalAmount: number }>) {
      totalInvoices += c.count;
      if (c._id === 'completed') {
        completedCount += c.count;
        totalRevenue += c.totalAmount || 0;
      } else if (c._id === 'pending' || c._id === 'processing') {
        pendingCount += c.count;
      } else if (c._id === 'failed') {
        failedCount += c.count;
      }
    }

    const formattedTopUsers = topUsers.map((user: any, index: number) => ({
      id: user._id,
      rank: index + 1,
      email: user.email,
      username: user.fullName || user.email,
      balance: user.balance,
      role: user.role || 'customer',
      totalSpent: user.totalSpent || 0,
      totalPurchased: user.totalPurchased || 0,
      createdAt: user.createdAt,
    }));

    return NextResponse.json({
      success: true,
      data: {
        monthlyRevenue: monthlyData,
        transactionsByType,
        topUsers: formattedTopUsers,
        monthlyStats: {
          month,
          year,
          total: totalInvoices,
          completed: completedCount,
          pending: pendingCount,
          failed: failedCount,
          totalRevenue: Math.floor(totalRevenue),
          totalBonus: Math.floor(totalBonus),
        },
      },
    });
  } catch (error) {
    console.error('Get reports error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch reports data' },
      { status: 500 }
    );
  }
}
