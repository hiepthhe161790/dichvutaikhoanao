import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import Webhook from '@/lib/models/Webhook';
import User from '@/lib/models/User';
import ExternalOrderLog from '@/lib/models/ExternalOrderLog';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

function verifySecretConstantTime(provided: string, expected: string): boolean {
  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.byteLength !== bufB.byteLength) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * GET /api/webhooks/cleanup
 * Manual cleanup endpoint for Admin
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized - No token provided' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }

    const user = await User.findById(decoded.userId).lean<{ role?: string }>();
    if (!user || user.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const expectedKey = process.env.CLEANUP_API_KEY;
    if (expectedKey) {
      const apiKey = req.headers.get('x-cleanup-key') || '';
      if (!verifySecretConstantTime(apiKey, expectedKey)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const now = new Date();
    const result = await Webhook.deleteMany({
      status: { $in: ['pending', 'expired'] },
      expiresAt: { $lt: now },
    });

    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    const deleteLogsResult = await ExternalOrderLog.deleteMany({
      createdAt: { $lt: fifteenDaysAgo },
    });

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const updateResult = await Webhook.updateMany(
      {
        status: 'pending',
        updatedAt: { $lt: twentyFourHoursAgo },
      },
      {
        $set: {
          status: 'expired',
          expiresAt: now,
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: 'Cleanup completed',
      deletedCount: result.deletedCount + deleteLogsResult.deletedCount,
      expiredCount: updateResult.modifiedCount,
      stats: {
        webhooksDeleted: result.deletedCount,
        sessionsExpired: updateResult.modifiedCount,
        externalLogsDeleted: deleteLogsResult.deletedCount,
      },
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    return NextResponse.json(
      { success: false, error: 'Cleanup failed' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/webhooks/cleanup
 * Scheduled cleanup (requires CRON_SECRET - fail-closed)
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || !verifySecretConstantTime(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const now = new Date();

    const deleteResult = await Webhook.deleteMany({
      status: { $in: ['pending', 'expired'] },
      $or: [{ expiresAt: { $lt: now } }, { status: 'expired' }],
    });

    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    const deleteLogsResult = await ExternalOrderLog.deleteMany({
      createdAt: { $lt: fifteenDaysAgo },
    });

    const [pendingCount, completedCount] = await Promise.all([
      Webhook.countDocuments({ status: 'pending' }),
      Webhook.countDocuments({ status: 'completed' }),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Scheduled cleanup executed',
      deletedCount: deleteResult.deletedCount + deleteLogsResult.deletedCount,
      stats: {
        pendingSessions: pendingCount,
        completedSessions: completedCount,
        expiredDeleted: deleteResult.deletedCount,
        externalLogsDeleted: deleteLogsResult.deletedCount,
      },
    });
  } catch (error) {
    console.error('Scheduled cleanup error:', error);
    return NextResponse.json(
      { success: false, error: 'Scheduled cleanup failed' },
      { status: 500 }
    );
  }
}
