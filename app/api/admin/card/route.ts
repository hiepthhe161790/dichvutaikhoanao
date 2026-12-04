import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import CardDeposit from '@/lib/models/CardDeposit';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { decrypt } from '@/lib/encryption';
import { logAction } from '@/lib/utils/logger';
import mongoose from 'mongoose';

function safeDecryptPin(rawPin: string): string {
  if (!rawPin) return '';
  try {
    return decrypt(rawPin);
  } catch {
    return rawPin;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden - Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const cardType = searchParams.get('cardType');
    const userIdParam = searchParams.get('userId');
    const page = searchParams.get('page') || '1';
    const limit = searchParams.get('limit') || '20';

    const query: Record<string, unknown> = {};
    if (status && status !== 'all') {
      query.status = status;
    }
    if (cardType && cardType !== 'all') {
      query.cardType = cardType;
    }
    if (userIdParam && mongoose.Types.ObjectId.isValid(userIdParam)) {
      query.userId = new mongoose.Types.ObjectId(userIdParam);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [cardDepositsRaw, total] = await Promise.all([
      CardDeposit.find(query)
        .populate('userId', 'email username fullName balance')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      CardDeposit.countDocuments(query),
    ]);

    const cardDeposits = cardDepositsRaw.map((c: any) => ({
      ...c,
      pin: safeDecryptPin(c.pin),
      fee: c.amount > 0 ? Math.round((1 - (c.actualAmount || 0) / c.amount) * 100) : 0,
    }));

    return NextResponse.json({
      success: true,
      data: cardDeposits,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('Get admin card deposits error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch card deposits' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden - Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const { id, status, reason } = body;

    if (!id || !status || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Valid id and status are required' },
        { status: 400 }
      );
    }

    const validStatuses = ['pending', 'completed', 'failed', 'processing'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const existingCard = await CardDeposit.findById(id).lean<any>();
    if (!existingCard) {
      return NextResponse.json({ error: 'Card deposit not found' }, { status: 404 });
    }

    if (existingCard.status === status) {
      return NextResponse.json({
        success: true,
        message: 'Card deposit status unchanged',
        data: existingCard,
      });
    }

    if (existingCard.status === 'completed' || existingCard.status === 'failed') {
      return NextResponse.json(
        { error: `Thẻ cào này đã ở trạng thái kết thúc (${existingCard.status}), không thể duyệt lại.` },
        { status: 409 }
      );
    }

    const updated = await CardDeposit.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ['pending', 'processing'] },
      },
      {
        $set: {
          status,
          ...(status === 'completed' || status === 'failed' ? { processedAt: new Date() } : {}),
          ...(reason ? { reason: String(reason).trim() } : {}),
        },
      },
      { new: true }
    ).populate('userId', 'email username balance');

    if (!updated) {
      return NextResponse.json(
        { error: 'Thẻ cào đã được xử lý bởi một tiến trình khác' },
        { status: 409 }
      );
    }

    if (status === 'completed') {
      const targetUserId = (updated.userId as any)?._id || existingCard.userId;
      let updatedUser;
      try {
        updatedUser = await User.findByIdAndUpdate(
          targetUserId,
          { $inc: { balance: updated.actualAmount } },
          { new: true }
        );
      } catch (creditErr) {
        await CardDeposit.findByIdAndUpdate(id, {
          $set: { status: existingCard.status },
          $unset: { processedAt: 1 },
        });
        throw creditErr;
      }

      if (!updatedUser) {
        await CardDeposit.findByIdAndUpdate(id, {
          $set: { status: existingCard.status },
          $unset: { processedAt: 1 },
        });
        return NextResponse.json(
          { error: 'Không tìm thấy tài khoản người dùng để cộng tiền thẻ cào' },
          { status: 404 }
        );
      }

      const balanceAfter = updatedUser.balance;
      const balanceBefore = balanceAfter - updated.actualAmount;

      await Transaction.create({
        userId: updatedUser._id,
        type: 'deposit',
        amount: updated.actualAmount,
        status: 'completed',
        method: 'card',
        relatedOrderId: updated._id,
        relatedModel: 'CardDeposit',
        description: `Nạp thẻ cào ${updated.cardType.toUpperCase()} mệnh giá ${updated.amount.toLocaleString('vi-VN')}đ (Seri: ${updated.serial})`,
        balanceBefore,
        balanceAfter,
      });
    }

    await logAction({
      action: `admin_card_update_${status}`,
      actor: decoded.userId,
      actorRole: 'admin',
      target: 'transaction',
      targetId: id,
      changes: [
        { field: 'status', oldValue: existingCard.status, newValue: status },
        { field: 'actualAmount', oldValue: 0, newValue: updated.actualAmount },
      ],
      status: 'success',
    });

    return NextResponse.json({
      success: true,
      message: 'Card deposit updated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('Update card deposit error:', error);
    return NextResponse.json(
      { error: 'Failed to update card deposit' },
      { status: 500 }
    );
  }
}
