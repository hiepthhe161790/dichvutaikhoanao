import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import CardDeposit from '@/lib/models/CardDeposit';
import User from '@/lib/models/User';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import mongoose from 'mongoose';

const CARD_CONFIGS = {
  viettel: { fee: 0.3, name: 'Viettel' },
  mobifone: { fee: 0.3, name: 'Mobifone' },
  vinaphone: { fee: 0.3, name: 'Vinaphone' },
  vietnamobile: { fee: 0.3, name: 'Vietnamobile' },
  gmobile: { fee: 0.3, name: 'Gmobile' },
  zing: { fee: 0.2, name: 'Zing' },
  gate: { fee: 0.2, name: 'Gate' },
  garena: { fee: 0.2, name: 'Garena' },
  vcoin: { fee: 0.2, name: 'Vcoin' },
};

const CARD_DENOMINATIONS = [10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000];
const CARD_CODE_REGEX = /^[a-zA-Z0-9]{8,25}$/;

/**
 * GET /api/card
 * Get authenticated user's card deposits
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const page = searchParams.get('page') || '1';
    const limit = searchParams.get('limit') || '10';

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }
    const userId = decoded.userId;

    const query: Record<string, unknown> = { userId: new mongoose.Types.ObjectId(userId) };
    if (status) {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [cardDeposits, total] = await Promise.all([
      CardDeposit.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      CardDeposit.countDocuments(query),
    ]);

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
    console.error('Get card deposits error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch card deposits' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/card
 * Create a new card deposit
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }
    const userId = decoded.userId;

    const user = await User.findById(userId).select('status').lean<{ status?: string }>();
    if (!user || user.status !== 'active') {
      return NextResponse.json(
        { error: 'Tài khoản của bạn không hoạt động hoặc đã bị khóa' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { cardType, serial, pin, amount } = body;

    if (
      typeof cardType !== 'string' ||
      typeof serial !== 'string' ||
      typeof pin !== 'string' ||
      typeof amount !== 'number'
    ) {
      return NextResponse.json(
        { error: 'Missing or invalid required fields' },
        { status: 400 }
      );
    }

    const cleanSerial = serial.trim();
    const cleanPin = pin.trim();

    if (!CARD_CODE_REGEX.test(cleanSerial) || !CARD_CODE_REGEX.test(cleanPin)) {
      return NextResponse.json(
        { error: 'Số Seri và Mã thẻ phải từ 8 đến 25 ký tự chữ hoặc số' },
        { status: 400 }
      );
    }

    if (!CARD_CONFIGS[cardType as keyof typeof CARD_CONFIGS]) {
      return NextResponse.json({ error: 'Invalid card type' }, { status: 400 });
    }

    if (!CARD_DENOMINATIONS.includes(amount)) {
      return NextResponse.json({ error: 'Invalid card denomination' }, { status: 400 });
    }

    // Check duplicate card without leaking existing document / PIN
    const existing = await CardDeposit.exists({ cardType, serial: cleanSerial });
    if (existing) {
      return NextResponse.json(
        { error: 'Thẻ cào với số Seri này đã tồn tại trong hệ thống' },
        { status: 400 }
      );
    }

    const config = CARD_CONFIGS[cardType as keyof typeof CARD_CONFIGS];
    const fee = amount * config.fee;
    const actualAmount = Math.floor(amount - fee);

    const cardDeposit = new CardDeposit({
      userId: new mongoose.Types.ObjectId(userId),
      cardType,
      serial: cleanSerial,
      pin: cleanPin,
      amount,
      actualAmount,
      status: 'pending',
    });

    try {
      const saved = await cardDeposit.save();
      return NextResponse.json(
        {
          success: true,
          message: 'Card deposit created successfully',
          data: saved,
        },
        { status: 201 }
      );
    } catch (saveErr: any) {
      if (saveErr?.code === 11000) {
        return NextResponse.json(
          { error: 'Thẻ cào với số Seri này đã tồn tại trong hệ thống' },
          { status: 400 }
        );
      }
      throw saveErr;
    }
  } catch (error) {
    console.error('Create card deposit error:', error);
    return NextResponse.json(
      { error: 'Failed to create card deposit' },
      { status: 500 }
    );
  }
}
