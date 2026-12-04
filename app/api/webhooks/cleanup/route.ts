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

async function performSafeCleanup() {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // 1. Mark stale pending webhooks older than 24h as expired FIRST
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

  // 2. Delete ONLY pending/expired webhooks past expiresAt (NEVER delete 'completed' or 'mismatch' forensic logs!)
  const webhookDeleteResult = await Webhook.deleteMany({
    status: { $in: ['pending', 'expired'] },
    expiresAt: { $lt: now },
  });

  // 3. Delete resolved ExternalOrderLogs older than 15 days (NEVER delete 'pending' logs awaiting manual reconciliation!)
  const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
  const deleteLogsResult = await ExternalOrderLog.deleteMany({
    status: { $in: ['success', 'failed'] },
    createdAt: { $lt: fifteenDaysAgo },
  });

  return {
    expiredCount: updateResult.modifiedCount,
    webhooksDeleted: webhookDeleteResult.deletedCount,
    externalLogsDeleted: deleteLogsResult.deletedCount,
  };
}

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

    const user = await User.findById(decoded.userId).lean<{ role?: string; status?: string }>();
    if (!user || user.role !== 'admin' || user.status !== 'active') {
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

    const stats = await performSafeCleanup();

    return NextResponse.json({
      success: true,
      message: 'Cleanup completed',
      deletedCount: stats.webhooksDeleted + stats.externalLogsDeleted,
      expiredCount: stats.expiredCount,
      stats: {
        webhooksDeleted: stats.webhooksDeleted,
        sessionsExpired: stats.expiredCount,
        externalLogsDeleted: stats.externalLogsDeleted,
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

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || !verifySecretConstantTime(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const stats = await performSafeCleanup();

    const [pendingCount, completedCount] = await Promise.all([
      Webhook.countDocuments({ status: 'pending' }),
      Webhook.countDocuments({ status: 'completed' }),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Scheduled cleanup executed',
      deletedCount: stats.webhooksDeleted + stats.externalLogsDeleted,
      stats: {
        pendingSessions: pendingCount,
        completedSessions: completedCount,
        expiredDeleted: stats.webhooksDeleted,
        externalLogsDeleted: stats.externalLogsDeleted,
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
