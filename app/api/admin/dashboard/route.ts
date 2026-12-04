import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import Order from '@/lib/models/Order';
import ServiceOrder from '@/lib/models/ServiceOrder';
import Invoice from '@/lib/models/Invoice';
import CardDeposit from '@/lib/models/CardDeposit';
import Webhook from '@/lib/models/Webhook';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { hasApiAccess, Role } from '@/lib/config/permissions';

function computeGrowthPercent(current: number, previous: number): number {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

// GET /api/admin/dashboard - Lấy thống kê dashboard
export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromCookies(request);
    const decoded = token ? verifyToken(token) : null;
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const activeRole = (request.headers.get('x-user-role') as Role) || (decoded.role as Role);
    if (!hasApiAccess(activeRole, '/api/admin/dashboard', 'GET')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const isStaff = activeRole === 'staff';

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalAccountOrders,
      totalServiceOrders,
      totalInvoices,
      completedInvoices,
      pendingInvoices,
      failedInvoices,
      webhooksCount,
      recentOrders,
      recentInvoicesRaw,
      invoiceTotalsAgg,
      cardTotalsAgg,
      currentPeriodUsers,
      previousPeriodUsers,
      currentPeriodOrders,
      previousPeriodOrders,
      depositPeriodAgg,
      cardPeriodAgg,
    ] = await Promise.all([
      User.countDocuments(),
      Order.countDocuments(),
      ServiceOrder.countDocuments(),
      Invoice.countDocuments(),
      Invoice.countDocuments({ status: 'completed' }),
      Invoice.countDocuments({ status: 'pending' }),
      Invoice.countDocuments({ status: 'failed' }),
      Webhook.countDocuments(),
      isStaff
        ? Promise.resolve([])
        : Order.find()
            .sort({ createdAt: -1 })
            .limit(10)
            .populate('userId', 'email fullName')
            .populate('productId', 'title price')
            .lean(),
      isStaff
        ? Promise.resolve([])
        : Invoice.find()
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
      isStaff
        ? Promise.resolve([])
        : Invoice.aggregate([
            { $match: { status: 'completed' } },
            {
              $group: {
                _id: null,
                totalDeposited: { $sum: { $ifNull: ['$amount', 0] } },
                totalBonus: { $sum: { $ifNull: ['$bonus', 0] } },
              },
            },
          ]),
      isStaff
        ? Promise.resolve([])
        : CardDeposit.aggregate([
            { $match: { status: 'completed' } },
            {
              $group: {
                _id: null,
                totalActual: { $sum: { $ifNull: ['$actualAmount', 0] } },
              },
            },
          ]),
      User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      User.countDocuments({ createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } }),
      Order.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      Order.countDocuments({ createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } }),
      isStaff
        ? Promise.resolve([])
        : Invoice.aggregate([
            {
              $match: {
                status: 'completed',
                createdAt: { $gte: sixtyDaysAgo },
              },
            },
            {
              $group: {
                _id: {
                  $cond: [{ $gte: ['$createdAt', thirtyDaysAgo] }, 'current', 'previous'],
                },
                total: { $sum: { $ifNull: ['$amount', 0] } },
              },
            },
          ]),
      isStaff
        ? Promise.resolve([])
        : CardDeposit.aggregate([
            {
              $match: {
                status: 'completed',
                createdAt: { $gte: sixtyDaysAgo },
              },
            },
            {
              $group: {
                _id: {
                  $cond: [{ $gte: ['$createdAt', thirtyDaysAgo] }, 'current', 'previous'],
                },
                total: { $sum: { $ifNull: ['$actualAmount', 0] } },
              },
            },
          ]),
    ]);

    const totalOrders = totalAccountOrders + totalServiceOrders;

    const userIds = recentInvoicesRaw
      .map((inv: any) => inv.userId)
      .filter((id: unknown) => Boolean(id));
    const users =
      userIds.length > 0
        ? await User.find({ _id: { $in: userIds } })
            .select('email fullName')
            .lean()
        : [];
    const userMap = new Map(users.map((u: any) => [u._id.toString(), u]));

    const totalDeposited =
      (invoiceTotalsAgg[0]?.totalDeposited || 0) + (cardTotalsAgg[0]?.totalActual || 0);
    const totalBonus = invoiceTotalsAgg[0]?.totalBonus || 0;

    const currentDeposited =
      (depositPeriodAgg.find((row: { _id: string; total: number }) => row._id === 'current')?.total || 0) +
      (cardPeriodAgg.find((row: { _id: string; total: number }) => row._id === 'current')?.total || 0);
    const previousDeposited =
      (depositPeriodAgg.find((row: { _id: string; total: number }) => row._id === 'previous')?.total || 0) +
      (cardPeriodAgg.find((row: { _id: string; total: number }) => row._id === 'previous')?.total || 0);

    const userGrowth = computeGrowthPercent(currentPeriodUsers, previousPeriodUsers);
    const orderGrowth = computeGrowthPercent(currentPeriodOrders, previousPeriodOrders);
    const depositGrowth = computeGrowthPercent(currentDeposited, previousDeposited);

    const systemStatus = {
      server: 'online',
      database: 'healthy',
      apiResponse: 'fast',
      uptime: 99.9,
    };

    return NextResponse.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalOrders,
          totalDeposited: Math.floor(totalDeposited),
          totalBonus: Math.floor(totalBonus),
          userGrowth,
          orderGrowth,
          depositGrowth,
        },
        invoices: {
          total: totalInvoices,
          completed: completedInvoices,
          pending: pendingInvoices,
          failed: failedInvoices,
          completionRate: totalInvoices > 0 ? Math.round((completedInvoices / totalInvoices) * 100) : 0,
        },
        webhooks: webhooksCount,
        recentOrders: recentOrders.map((order: any) => ({
          id: order._id,
          user: order.userId?.email || 'Unknown',
          product: order.productId?.title || 'Unknown',
          amount: order.totalPrice,
          date: order.createdAt,
          status: order.status,
        })),
        recentInvoices: recentInvoicesRaw.map((invoice: any) => {
          const user = invoice.userId ? userMap.get(invoice.userId.toString()) : undefined;
          return {
            id: invoice._id,
            user: user?.email || 'Unknown',
            amount: invoice.amount,
            bonus: invoice.bonus,
            total: invoice.amount + (invoice.bonus || 0),
            date: invoice.createdAt,
            status: invoice.status,
          };
        }),
        systemStatus,
      },
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch dashboard data' },
      { status: 500 }
    );
  }
}
