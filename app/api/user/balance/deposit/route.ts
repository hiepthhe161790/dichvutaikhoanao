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

const MIN_DEPOSIT_AMOUNT = 10_000;
const MAX_DEPOSIT_AMOUNT = 500_000_000;

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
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

    const numericAmount =
      typeof amount === 'number' ? amount : Number(String(amount ?? '').trim());

    if (
      !Number.isSafeInteger(numericAmount) ||
      numericAmount < MIN_DEPOSIT_AMOUNT ||
      numericAmount > MAX_DEPOSIT_AMOUNT
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Số tiền nạp phải là số nguyên từ ${MIN_DEPOSIT_AMOUNT.toLocaleString('vi-VN')} đến ${MAX_DEPOSIT_AMOUNT.toLocaleString('vi-VN')} VNĐ`,
        },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đã bị khóa hoặc chưa kích hoạt' },
        { status: 403 }
      );
    }

    if (method === 'manual' && bankAccountId) {
      if (!mongoose.Types.ObjectId.isValid(bankAccountId)) {
        return NextResponse.json(
          { success: false, error: 'Tài khoản ngân hàng không hợp lệ' },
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

    // Calculate integer bonus amount
    const tierBonusPercent = calculateBonusPercentage(numericAmount);
    const adminBonusPercent = user.bonusPercentage || 0;
    const bonusPercent = Math.max(tierBonusPercent, adminBonusPercent);
    const bonusAmount = Math.floor((numericAmount * bonusPercent) / 100);
    const totalAmount = numericAmount + bonusAmount;

    // Generate unique orderCode using CSPRNG
    let orderCode = Math.floor(Date.now() / 1000) * 10000 + crypto.randomInt(0, 10000);
    let exists = await Invoice.exists({ orderCode });
    while (exists) {
      orderCode = Math.floor(Date.now() / 1000) * 10000 + crypto.randomInt(0, 10000);
      exists = await Invoice.exists({ orderCode });
    }

    const safeDescription = `nap tien ${orderCode}`.slice(0, 25);

    let checkoutUrl = '';
    let qrCode = '';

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
          { success: false, error: 'Không thể tạo mã QR thanh toán PayOS' },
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
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      ...(qrCode && { qrCode }),
      ...(checkoutUrl && { checkoutUrl }),
    });

    const savedInvoice = await invoice.save();

    if (method === 'manual' && resend) {
      (async () => {
        try {
          const settings = await Settings.findOne().lean<{ platformEmail?: string }>();
          if (settings && settings.platformEmail) {
            const userDisplay = `${user.fullName} (${user.email})`;
            const emailName = process.env.EMAIL_NAME || 'Admin Notification';
            const emailSender = process.env.EMAIL_VERIFIED_SENDER || 'onboarding@resend.dev';

            await resend.emails.send({
              from: `${emailName} <${emailSender}>`,
              to: [settings.platformEmail],
              subject: `💰 Yêu cầu nạp tiền mới: ${orderCode}`,
              html: `
                <h2>Yêu cầu nạp tiền thủ công mới</h2>
                <p><strong>Người dùng:</strong> ${userDisplay}</p>
                <p><strong>Mã giao dịch:</strong> ${orderCode}</p>
                <p><strong>Số tiền:</strong> ${numericAmount.toLocaleString('vi-VN')} VNĐ</p>
                <p><strong>Nội dung CK:</strong> ${safeDescription}</p>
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
        `• <b>Người dùng:</b> ${user.fullName} (${user.email})\n` +
        `• <b>Mã hóa đơn:</b> <code>${orderCode}</code>\n` +
        `• <b>Số tiền:</b> ${numericAmount.toLocaleString('vi-VN')} VNĐ\n` +
        `• <b>Hình thức:</b> ${method === 'payos' ? 'PayOS QR' : 'Chuyển khoản thủ công'}\n` +
        `• <b>Nội dung CK ngân hàng:</b> <code>${safeDescription}</code>`;
      await sendTelegramAlert(telegramMessage);
    })();

    return NextResponse.json({
      success: true,
      message: 'Deposit request created successfully',
      data: {
        orderCode,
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
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
