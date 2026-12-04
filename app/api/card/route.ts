import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import CardDeposit from '@/lib/models/CardDeposit';
import User from '@/lib/models/User';
import Settings from '@/lib/models/Settings';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { encrypt, decrypt } from '@/lib/encryption';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { resend } from '@/lib/resend';
import { logAction } from '@/lib/utils/logger';
import { escapeHtml } from '@/lib/utils/html';
import { apiLimiter } from '@/lib/rate-limiter';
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
const MAX_PENDING_CARDS_PER_USER = 5;

function maskPin(encryptedOrPlainPin: string): string {
  try {
    const plain = decrypt(encryptedOrPlainPin);
    if (!plain || plain.length <= 4) return '****';
    return `****${plain.slice(-4)}`;
  } catch {
    return '****';
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const page = searchParams.get('page') || '1';
    const limit = searchParams.get('limit') || '10';

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập để tiếp tục' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Phiên đăng nhập không hợp lệ' }, { status: 401 });
    }
    const userId = decoded.userId;

    const query: Record<string, unknown> = { userId: new mongoose.Types.ObjectId(userId) };
    if (status) {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [cardDepositsRaw, total] = await Promise.all([
      CardDeposit.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      CardDeposit.countDocuments(query),
    ]);

    // Mask PIN server-side so plaintext PIN is never exposed in customer API JSON
    const cardDeposits = cardDepositsRaw.map((c: any) => ({
      ...c,
      pin: maskPin(c.pin),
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
    console.error('Get card deposits error:', error);
    return NextResponse.json(
      { error: 'Không thể tải lịch sử nạp thẻ cào' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const token = getTokenFromCookies(req);
    if (!token) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập để nạp thẻ' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Phiên đăng nhập không hợp lệ' }, { status: 401 });
    }
    const userId = decoded.userId;

    const allowed = await apiLimiter.isAllowed(`card-deposit:${userId}`);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Bạn gửi thẻ quá nhanh, vui lòng thử lại sau ít phút' },
        { status: 429 }
      );
    }

    const user = await User.findById(userId)
      .select('status fullName email')
      .lean<{ status?: string; fullName?: string; email?: string }>();
    if (!user || user.status !== 'active') {
      return NextResponse.json(
        { error: 'Tài khoản của bạn không hoạt động hoặc đã bị khóa' },
        { status: 403 }
      );
    }

    const pendingCount = await CardDeposit.countDocuments({
      userId: new mongoose.Types.ObjectId(userId),
      status: { $in: ['pending', 'processing'] },
    });
    if (pendingCount >= MAX_PENDING_CARDS_PER_USER) {
      return NextResponse.json(
        { error: `Bạn đang có ${pendingCount} thẻ chờ duyệt. Vui lòng đợi hệ thống xử lý xong trước khi gửi thêm.` },
        { status: 429 }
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
        { error: 'Vui lòng điền đầy đủ thông tin thẻ cào hợp lệ' },
        { status: 400 }
      );
    }

    // Normalize serial to uppercase to prevent case-sensitivity duplicate bypass
    const cleanSerial = serial.trim().toUpperCase();
    const cleanPin = pin.trim();

    if (!CARD_CODE_REGEX.test(cleanSerial) || !CARD_CODE_REGEX.test(cleanPin)) {
      return NextResponse.json(
        { error: 'Số Seri và Mã thẻ phải từ 8 đến 25 ký tự chữ hoặc số' },
        { status: 400 }
      );
    }

    if (!CARD_CONFIGS[cardType as keyof typeof CARD_CONFIGS]) {
      return NextResponse.json({ error: 'Nhà mạng thẻ cào không hợp lệ' }, { status: 400 });
    }

    if (!CARD_DENOMINATIONS.includes(amount)) {
      return NextResponse.json({ error: 'Mệnh giá thẻ không hợp lệ' }, { status: 400 });
    }

    // Check active/completed duplicate card (allows re-submitting if a prior submission failed due to PIN typo)
    const existing = await CardDeposit.exists({
      cardType,
      serial: cleanSerial,
      status: { $in: ['pending', 'processing', 'completed'] },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'Thẻ cào với số Seri này đang chờ xử lý hoặc đã được nạp trước đó' },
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
      pin: encrypt(cleanPin),
      amount,
      actualAmount,
      status: 'pending',
    });

    try {
      const saved = await cardDeposit.save();
      const safeUserStr = escapeHtml(`${user.fullName || 'Khách hàng'} (${user.email || userId})`);

      await logAction({
        action: 'create_card_deposit',
        actor: userId,
        actorRole: 'customer',
        target: 'transaction',
        targetId: saved._id.toString(),
        changes: [
          { field: 'cardType', oldValue: '', newValue: cardType },
          { field: 'amount', oldValue: 0, newValue: amount },
          { field: 'actualAmount', oldValue: 0, newValue: actualAmount },
        ],
        status: 'success',
      });

      // Alert Admin via Telegram & Email immediately
      (async () => {
        await sendTelegramAlert(
          `<b>💳 Yêu cầu nạp thẻ cào mới (Cần duyệt)</b>\n` +
            `• <b>Người dùng:</b> ${safeUserStr}\n` +
            `• <b>Nhà mạng:</b> ${escapeHtml(config.name)}\n` +
            `• <b>Mệnh giá:</b> ${amount.toLocaleString('vi-VN')} VNĐ (Thực nhận: ${actualAmount.toLocaleString('vi-VN')} VNĐ)\n` +
            `• <b>Số Seri:</b> <code>${escapeHtml(cleanSerial)}</code>\n` +
            `<i>Vui lòng vào Admin → Duyệt thẻ cào để kiểm tra và cộng số dư.</i>`
        );

        if (resend) {
          try {
            const settings = await Settings.findOne().lean<{ platformEmail?: string }>();
            if (settings?.platformEmail) {
              const emailName = process.env.EMAIL_NAME || 'Admin Notification';
              const emailSender = process.env.EMAIL_VERIFIED_SENDER || 'onboarding@resend.dev';
              await resend.emails.send({
                from: `${emailName} <${emailSender}>`,
                to: [settings.platformEmail],
                subject: `💳 Thẻ cào chờ duyệt: ${config.name} ${amount.toLocaleString('vi-VN')}đ`,
                html: `
                  <h2>Yêu cầu nạp thẻ cào mới</h2>
                  <p><strong>Người dùng:</strong> ${safeUserStr}</p>
                  <p><strong>Nhà mạng:</strong> ${escapeHtml(config.name)}</p>
                  <p><strong>Mệnh giá:</strong> ${amount.toLocaleString('vi-VN')} VNĐ</p>
                  <p><strong>Thực nhận:</strong> ${actualAmount.toLocaleString('vi-VN')} VNĐ</p>
                  <p><strong>Số Seri:</strong> ${escapeHtml(cleanSerial)}</p>
                  <p>Vui lòng truy cập trang Quản trị (mục Duyệt thẻ cào) để xử lý.</p>
                `,
              });
            }
          } catch (mailErr) {
            console.error('Failed to send card deposit email alert:', mailErr);
          }
        }
      })();

      const responseObj = saved.toObject();
      responseObj.pin = `****${cleanPin.slice(-4)}`;

      return NextResponse.json(
        {
          success: true,
          message: 'Gửi thẻ cào thành công, vui lòng chờ hệ thống kiểm duyệt',
          data: responseObj,
        },
        { status: 201 }
      );
    } catch (saveErr: any) {
      if (saveErr?.code === 11000) {
        return NextResponse.json(
          { error: 'Thẻ cào với số Seri này đang chờ xử lý hoặc đã được nạp trước đó' },
          { status: 400 }
        );
      }
      throw saveErr;
    }
  } catch (error) {
    console.error('Create card deposit error:', error);
    return NextResponse.json(
      { error: 'Lỗi hệ thống khi gửi thẻ cào, vui lòng thử lại' },
      { status: 500 }
    );
  }
}
