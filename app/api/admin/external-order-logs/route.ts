import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import ExternalOrderLog from '@/lib/models/ExternalOrderLog';
import Order from '@/lib/models/Order';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { decrypt } from '@/lib/encryption';
import { logAction } from '@/lib/utils/logger';

function verifyAdmin(request: NextRequest) {
  const token = getTokenFromCookies(request);
  if (!token) return null;
  const decoded = verifyToken(token);
  if (!decoded || decoded.role !== 'admin') return null;
  return decoded;
}

// GET /api/admin/external-order-logs — Lịch sử giao dịch với provider ngoài
export async function GET(request: NextRequest) {
  try {
    const admin = verifyAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const { searchParams } = new URL(request.url);
    const providerId = searchParams.get('providerId');
    const status = searchParams.get('status');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));

    const query: Record<string, unknown> = {};
    if (providerId && mongoose.Types.ObjectId.isValid(providerId)) {
      query.providerId = providerId;
    }
    if (status && ['success', 'failed', 'pending'].includes(status)) {
      query.status = status;
    }

    const [total, logsRaw] = await Promise.all([
      ExternalOrderLog.countDocuments(query),
      ExternalOrderLog.find(query)
        .populate('providerId', 'name slug')
        .populate('userId', 'email fullName')
        .populate('localProductId', 'title')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const logs = logsRaw.map((log: any) => ({
      ...log,
      parsedAccounts: Array.isArray(log.parsedAccounts)
        ? log.parsedAccounts.map((acc: any) => ({
            ...acc,
            password: acc?.password ? decrypt(acc.password) : acc?.password,
            emailPassword: acc?.emailPassword ? decrypt(acc.emailPassword) : undefined,
            raw: acc?.raw ? decrypt(acc.raw) : acc?._raw,
          }))
        : [],
    }));

    return NextResponse.json({
      success: true,
      data: logs,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('GET /api/admin/external-order-logs error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load logs' }, { status: 500 });
  }
}

// PATCH /api/admin/external-order-logs — Đối soát thủ công đơn treo (Hoàn tiền giữ hoặc Xác nhận đã giao bù)
export async function PATCH(request: NextRequest) {
  try {
    const admin = verifyAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const body = await request.json();
    const { logId, action } = body;

    if (!logId || !mongoose.Types.ObjectId.isValid(logId) || !['refund', 'complete'].includes(action)) {
      return NextResponse.json({ success: false, error: 'Tham số đối soát không hợp lệ' }, { status: 400 });
    }

    const existingLog = await ExternalOrderLog.findById(logId).lean<any>();
    if (!existingLog) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy bản ghi log' }, { status: 404 });
    }

    if (existingLog.status !== 'pending') {
      return NextResponse.json(
        { success: false, error: 'Bản ghi này đã được xử lý trước đó' },
        { status: 409 }
      );
    }

    if (action === 'refund') {
      const updatedLog = await ExternalOrderLog.findOneAndUpdate(
        { _id: logId, status: 'pending' },
        {
          $set: {
            status: 'failed',
            reconciledAt: new Date(),
            heldAmount: 0,
            errorMessage: `${existingLog.errorMessage || ''} [Admin đã hoàn tiền cho khách]`.trim(),
          },
        },
        { new: true }
      );

      if (!updatedLog) {
        return NextResponse.json({ success: false, error: 'Log đã được xử lý đồng thời' }, { status: 409 });
      }

      const refundAmount = Number(existingLog.heldAmount) || 0;
      if (existingLog.userId && refundAmount > 0) {
        const updatedUser = await User.findByIdAndUpdate(
          existingLog.userId,
          { $inc: { balance: refundAmount } },
          { new: true }
        );

        if (existingLog.localOrderId) {
          await Order.findByIdAndUpdate(existingLog.localOrderId, {
            $set: { status: 'refunded', notes: 'Admin hoàn tiền đối soát đơn mua ngoài bị timeout' },
          });
          await Transaction.updateMany(
            { relatedOrderId: existingLog.localOrderId, status: 'pending' },
            { $set: { status: 'cancelled' } }
          );
        }

        if (updatedUser) {
          await Transaction.create({
            userId: updatedUser._id,
            type: 'refund',
            amount: refundAmount,
            status: 'completed',
            method: 'wallet',
            relatedOrderId: existingLog.localOrderId,
            relatedModel: existingLog.localOrderId ? 'Order' : undefined,
            description: `Hoàn tiền tạm giữ đối soát đơn ngoài (Log #${String(logId).slice(-6).toUpperCase()})`,
            balanceBefore: updatedUser.balance - refundAmount,
            balanceAfter: updatedUser.balance,
          });
        }
      }

      await logAction({
        action: 'reconcile_external_refund',
        actor: admin.userId,
        actorRole: 'admin',
        target: 'order',
        targetId: String(existingLog.localOrderId || logId),
        status: 'success',
      });

      return NextResponse.json({
        success: true,
        message: `Đã hoàn ${refundAmount.toLocaleString('vi-VN')}đ vào ví khách hàng`,
      });
    }

    // action === 'complete'
    const updatedLog = await ExternalOrderLog.findOneAndUpdate(
      { _id: logId, status: 'pending' },
      {
        $set: {
          status: 'success',
          reconciledAt: new Date(),
          heldAmount: 0,
        },
      },
      { new: true }
    );

    if (!updatedLog) {
      return NextResponse.json({ success: false, error: 'Log đã được xử lý đồng thời' }, { status: 409 });
    }

    const heldAmount = Number(existingLog.heldAmount) || 0;
    if (existingLog.userId && heldAmount > 0) {
      await User.findByIdAndUpdate(existingLog.userId, {
        $inc: { totalPurchased: existingLog.quantity || 1, totalSpent: heldAmount },
      });
    }

    if (existingLog.localOrderId) {
      await Order.findByIdAndUpdate(existingLog.localOrderId, {
        $set: { status: 'completed', notes: 'Đã đối soát và giao đơn thành công bởi Admin' },
      });
      await Transaction.updateMany(
        { relatedOrderId: existingLog.localOrderId, status: 'pending' },
        { $set: { status: 'completed' } }
      );
    }

    await logAction({
      action: 'reconcile_external_complete',
      actor: admin.userId,
      actorRole: 'admin',
      target: 'order',
      targetId: String(existingLog.localOrderId || logId),
      status: 'success',
    });

    return NextResponse.json({
      success: true,
      message: 'Đã xác nhận hoàn tất đối soát đơn hàng',
    });
  } catch (error) {
    console.error('PATCH /api/admin/external-order-logs error:', error);
    return NextResponse.json({ success: false, error: 'Lỗi xử lý đối soát' }, { status: 500 });
  }
}
