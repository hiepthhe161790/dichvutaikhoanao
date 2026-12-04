import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import axios from 'axios';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Invoice from '@/lib/models/Invoice';
import User from '@/lib/models/User';
import Settings from '@/lib/models/Settings';
import BankAccount from '@/lib/models/BankAccount';
import { resend } from '@/lib/resend';
import { calculateBonusPercentage } from '@/lib/utils/bonus-utils';
import { logAction } from '@/lib/utils/logger';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { escapeHtml } from '@/lib/utils/html';
import { apiLimiter } from '@/lib/rate-limiter';

const HARD_MIN_DEPOSIT = 10_000;
const HARD_MAX_DEPOSIT = 500_000_000;
const MAX_PENDING_INVOICES_PER_USER = 5;

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const allowed = await apiLimiter.isAllowed(`deposit:${userId}`);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { amount, method = 'payos', bankAccountId } = body;

    if (method !== 'payos' && method !== 'manual') {
      return NextResponse.json(
        { success: false, error: 'Phương thức thanh toán không hợp lệ' },
        { status: 400 }
      );
    }

    await connectDB();

    const [user, settings] = await Promise.all([
      User.findById(userId),
      Settings.findOne().lean<{
        enableAutoDeposit?: boolean;
        enableManualDeposit?: boolean;
        minDeposit?: number;
        maxDeposit?: number;
        platformEmail?: string;
      }>(),
    ]);

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy tài khoản người dùng' },
        { status: 404 }
      );
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đã bị khóa hoặc chưa kích hoạt' },
        { status: 403 }
      );
    }

    // Enforce Admin Settings gateway toggles
    if (method === 'payos' && settings && settings.enableAutoDeposit === false) {
      return NextResponse.json(
        { success: false, error: 'Cổng nạp tự động PayOS đang tạm bảo trì. Vui lòng chọn Nạp thủ công.' },
        { status: 403 }
      );
    }

    if (method === 'manual' && settings && settings.enableManualDeposit === false) {
      return NextResponse.json(
        { success: false, error: 'Cổng nạp chuyển khoản thủ công đang tạm ngưng. Vui lòng chọn Nạp tự động.' },
        { status: 403 }
      );
    }

    const minDeposit = Math.max(HARD_MIN_DEPOSIT, Number(settings?.minDeposit) || HARD_MIN_DEPOSIT);
    const maxDeposit = Math.min(
      HARD_MAX_DEPOSIT,
      Math.max(minDeposit, Number(settings?.maxDeposit) || 50_000_000)
    );

    const numericAmount =
      typeof amount === 'number' ? amount : Number(String(amount ?? '').trim());

    if (
      !Number.isSafeInteger(numericAmount) ||
      numericAmount < minDeposit ||
      numericAmount > maxDeposit
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Số tiền nạp phải là số nguyên từ ${minDeposit.toLocaleString('vi-VN')} đến ${maxDeposit.toLocaleString('vi-VN')} VNĐ`,
        },
        { status: 400 }
      );
    }

    // Require valid active bankAccountId for manual deposits
    if (method === 'manual') {
      if (!bankAccountId || typeof bankAccountId !== 'string' || !mongoose.Types.ObjectId.isValid(bankAccountId)) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng chọn tài khoản ngân hàng nhận tiền hợp lệ' },
          { status: 400 }
        );
      }
      const bankExists = await BankAccount.exists({ _id: bankAccountId, isActive: true });
      if (!bankExists) {
        return NextResponse.json(
          { success: false, error: 'Tài khoản ngân hàng không tồn tại hoặc đang tạm ngưng' },
          { status: 400 }
        );
      }
    }

    const now = new Date();
    // Auto-expire overdue pending invoices of this user before counting active ones
    await Invoice.updateMany(
      { userId: user._id.toString(), status: 'pending', expiresAt: { $lt: now } },
      { $set: { status: 'expired' } }
    );

    const activePendingCount = await Invoice.countDocuments({
      userId: user._id.toString(),
      status: 'pending',
    });

    if (activePendingCount >= MAX_PENDING_INVOICES_PER_USER) {
      return NextResponse.json(
        {
          success: false,
          error: `Bạn đang có ${activePendingCount} hóa đơn chờ thanh toán. Vui lòng hoàn tất hoặc chờ hết hạn trước khi tạo thêm.`,
        },
        { status: 429 }
      );
    }

    // Calculate integer bonus amount
    const tierBonusPercent = calculateBonusPercentage(numericAmount);
    const adminBonusPercent = user.bonusPercentage || 0;
    const bonusPercent = Math.max(tierBonusPercent, adminBonusPercent);
    const bonusAmount = Math.floor((numericAmount * bonusPercent) / 100);
    const totalAmount = numericAmount + bonusAmount;

    // Generate unique 7-digit orderCode so `NT${orderCode}` is strictly <= 9 chars (compatible with ALL PayOS banks)
    let orderCode = crypto.randomInt(1_000_000, 10_000_000);
    let exists = await Invoice.exists({ orderCode });
    let retries = 0;
    while (exists && retries < 15) {
      orderCode = crypto.randomInt(1_000_000, 10_000_000);
      exists = await Invoice.exists({ orderCode });
      retries++;
    }
    if (exists) {
      orderCode = Number(String(Date.now()).slice(-7));
    }

    const safeDescription = `NT${orderCode}`.slice(0, 9);

    let checkoutUrl = '';
    let qrCode = '';
    const payosExpiryMs = 30 * 60 * 1000; // 30 minutes
    const manualExpiryMs = 24 * 60 * 60 * 1000; // 24 hours

    if (method === 'payos') {
      const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
      const clientId = process.env.PAYOS_CLIENT_ID;
      const apiKey = process.env.PAYOS_API_KEY;

      if (!checksumKey || !clientId || !apiKey) {
        console.error('Missing PayOS config in environment variables');
        return NextResponse.json(
          { success: false, error: 'Cấu hình cổng thanh toán PayOS chưa đầy đủ' },
          { status: 500 }
        );
      }

      const appBaseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const cancelUrl = `${appBaseUrl}/deposit?status=cancelled`;
      const returnUrl = `${appBaseUrl}/deposit?status=success`;
      const expiredAtUnix = Math.floor((now.getTime() + payosExpiryMs) / 1000);

      const rawData = `amount=${numericAmount}&cancelUrl=${cancelUrl}&description=${safeDescription}&orderCode=${orderCode}&returnUrl=${returnUrl}`;
      const signature = crypto.createHmac('sha256', checksumKey).update(rawData).digest('hex');

      try {
        const payosRes = await axios.post(
          'https://api-merchant.payos.vn/v2/payment-requests',
          {
            orderCode,
            amount: numericAmount,
            description: safeDescription,
            cancelUrl,
            returnUrl,
            expiredAt: expiredAtUnix,
            signature,
          },
          {
            headers: {
              'x-client-id': clientId,
              'x-api-key': apiKey,
            },
            timeout: 15000,
          }
        );

        if (payosRes.data && payosRes.data.data) {
          checkoutUrl = payosRes.data.data.checkoutUrl;
          qrCode = payosRes.data.data.qrCode;
        } else {
          throw new Error(payosRes.data?.desc || 'Failed to create payment link on PayOS');
        }
      } catch (payosErr: any) {
        console.error('PayOS integration error:', payosErr.response?.data || payosErr.message);
        return NextResponse.json(
          { success: false, error: 'Không thể tạo mã QR thanh toán PayOS. Vui lòng thử lại hoặc chọn Nạp thủ công.' },
          { status: 502 }
        );
      }
    }

    const invoice = new Invoice({
      userId: user._id.toString(),
      orderCode,
      amount: numericAmount,
      bonus: bonusAmount,
      totalAmount,
      status: 'pending',
      description: safeDescription,
      paymentMethod: method,
      ...(bankAccountId && { bankAccountId }),
      expiresAt: new Date(now.getTime() + (method === 'payos' ? payosExpiryMs : manualExpiryMs)),
      ...(qrCode && { qrCode }),
      ...(checkoutUrl && { checkoutUrl }),
    });

    const savedInvoice = await invoice.save();

    const safeUserDisplay = escapeHtml(`${user.fullName} (${user.email})`);

    if (method === 'manual' && resend) {
      (async () => {
        try {
          if (settings && settings.platformEmail) {
            const emailName = process.env.EMAIL_NAME || 'Admin Notification';
            const emailSender = process.env.EMAIL_VERIFIED_SENDER || 'onboarding@resend.dev';

            await resend.emails.send({
              from: `${emailName} <${emailSender}>`,
              to: [settings.platformEmail],
              subject: `💰 Yêu cầu nạp tiền mới: #${orderCode}`,
              html: `
                <h2>Yêu cầu nạp tiền thủ công mới</h2>
                <p><strong>Người dùng:</strong> ${safeUserDisplay}</p>
                <p><strong>Mã giao dịch:</strong> #${orderCode}</p>
                <p><strong>Số tiền:</strong> ${numericAmount.toLocaleString('vi-VN')} VNĐ</p>
                <p><strong>Nội dung CK:</strong> ${escapeHtml(safeDescription)}</p>
                <br/>
                <p>Vui lòng kiểm tra tài khoản ngân hàng và duyệt yêu cầu trên trang Quản trị.</p>
              `,
            });
          }
        } catch (emailError) {
          console.error('Failed to send notification email:', emailError);
        }
      })();
    }

    await logAction({
      action: method === 'payos' ? 'create_deposit_payos' : 'create_deposit_manual',
      actor: user._id.toString(),
      actorRole: 'customer',
      target: 'transaction',
      targetId: savedInvoice._id.toString(),
      changes: [
        { field: 'amount', oldValue: 0, newValue: numericAmount },
        { field: 'bonus', oldValue: 0, newValue: bonusAmount },
        { field: 'method', oldValue: '', newValue: method },
      ],
      status: 'success',
    });

    (async () => {
      const telegramMessage =
        `<b>💰 Yêu cầu nạp tiền mới</b>\n` +
        `• <b>Người dùng:</b> ${safeUserDisplay}\n` +
        `• <b>Mã hóa đơn:</b> <code>${orderCode}</code>\n` +
        `• <b>Số tiền:</b> ${numericAmount.toLocaleString('vi-VN')} VNĐ\n` +
        `• <b>Hình thức:</b> ${method === 'payos' ? 'PayOS QR' : 'Chuyển khoản thủ công'}\n` +
        `• <b>Nội dung CK ngân hàng:</b> <code>${escapeHtml(safeDescription)}</code>`;
      await sendTelegramAlert(telegramMessage);
    })();

    return NextResponse.json({
      success: true,
      message: 'Tạo yêu cầu nạp tiền thành công',
      data: {
        orderCode,
        description: safeDescription,
        amount: numericAmount,
        bonus: bonusAmount,
        totalAmount,
        status: 'pending',
        checkoutUrl,
        qrCode,
        invoiceId: savedInvoice._id,
      },
    });
  } catch (error) {
    console.error('Deposit endpoint error:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi máy chủ nội bộ, vui lòng thử lại' },
      { status: 500 }
    );
  }
}
