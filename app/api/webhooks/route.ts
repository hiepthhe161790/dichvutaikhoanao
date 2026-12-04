import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Webhook from '@/lib/models/Webhook';
import Invoice from '@/lib/models/Invoice';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import crypto from 'crypto';
import { webhookLimiter, getClientIP } from '@/lib/rate-limiter';
import { redis, isRedisEnabled } from '@/lib/redis';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { logAction } from '@/lib/utils/logger';
import { escapeHtml } from '@/lib/utils/html';

interface WebhookRequestData {
  code?: string;
  desc?: string;
  success?: boolean;
  signature?: string;
  data: {
    accountNumber: string;
    amount: number;
    description: string;
    reference?: string;
    transactionDateTime: string;
    virtualAccountNumber?: string;
    counterAccountBankId?: string;
    counterAccountBankName?: string;
    counterAccountName?: string;
    counterAccountNumber?: string;
    virtualAccountName?: string;
    currency?: string;
    orderCode?: string | number;
    paymentLinkId?: string;
    code?: string;
    desc?: string;
  };
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatSignatureValue(val: unknown): string {
  if (val === null || val === undefined || val === 'null' || val === 'undefined') {
    return '';
  }
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  return String(val);
}

function verifyWebhookSignature(webhookData: WebhookRequestData): boolean {
  try {
    const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
    if (!checksumKey) {
      console.error('[Webhook] PAYOS_CHECKSUM_KEY is not configured');
      return false;
    }

    const signature = webhookData?.signature;
    if (!signature || typeof signature !== 'string') {
      console.warn('[Webhook] Missing or invalid signature field');
      return false;
    }

    if (!webhookData.data || typeof webhookData.data !== 'object') {
      return false;
    }

    const dataObj = webhookData.data as Record<string, unknown>;
    const sortedKeys = Object.keys(dataObj).sort();
    const dataString = sortedKeys
      .map((key) => `${key}=${formatSignatureValue(dataObj[key])}`)
      .join('&');

    const expectedSignature = crypto
      .createHmac('sha256', checksumKey)
      .update(dataString)
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'utf8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

    if (sigBuffer.byteLength !== expectedBuffer.byteLength) {
      return false;
    }

    return crypto.timingSafeEqual(sigBuffer, expectedBuffer);
  } catch (error) {
    console.error('[Webhook] Signature verification error:', error);
    return false;
  }
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const userId = req.headers.get('x-user-id');
    const userRole = req.headers.get('x-user-role');

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(req.url);
    const orderCode = searchParams.get('orderCode');
    const description = searchParams.get('description');
    const amount = searchParams.get('amount');
    const page = searchParams.get('page');
    const limitParam = searchParams.get('limit');

    // 1. User polling payment status by orderCode
    if (orderCode) {
      const orderCodeNum = Number(orderCode);
      if (!Number.isSafeInteger(orderCodeNum) || orderCodeNum <= 0) {
        return NextResponse.json(
          { success: false, error: 'Invalid orderCode' },
          { status: 400 }
        );
      }

      const invoice = await Invoice.findOne({ orderCode: orderCodeNum }).lean<{
        userId?: string;
        status?: string;
      }>();
      if (!invoice) {
        return NextResponse.json(
          { success: false, error: 'Invoice not found' },
          { status: 404 }
        );
      }

      if (invoice.userId !== userId && userRole !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Forbidden' },
          { status: 403 }
        );
      }

      if (invoice.status === 'completed') {
        return NextResponse.json({
          success: true,
          data: 'done',
        });
      }

      if (invoice.status === 'failed' || invoice.status === 'expired') {
        return NextResponse.json({
          success: true,
          data: invoice.status,
        });
      }

      if (isRedisEnabled && redis) {
        try {
          const cachedStatus = await redis.get<string>(`payment-status:${orderCodeNum}`);
          if (cachedStatus === 'done' || cachedStatus === 'failed' || cachedStatus === 'expired') {
            return NextResponse.json({
              success: true,
              data: cachedStatus,
            });
          }
        } catch (redisError) {
          console.error('[Webhook] Redis cache get error:', redisError);
        }
      }

      return NextResponse.json({
        success: true,
        data: 'none',
      });
    }

    // 2. Listing or searching raw webhooks is restricted to Admin only
    if (userRole !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    let query: Record<string, unknown> = {};
    const pageNum = Math.max(1, parseInt(page || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(limitParam || '10', 10) || 10));
    const skip = (pageNum - 1) * limit;

    if (description && amount) {
      const parsedAmount = parseInt(amount, 10);
      if (!Number.isNaN(parsedAmount)) {
        query = {
          'data.description': { $regex: escapeRegex(description), $options: 'i' },
          'data.amount': parsedAmount,
        };
      }
    }

    const [webhooks, total] = await Promise.all([
      Webhook.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Webhook.countDocuments(query),
    ]);

    return NextResponse.json({
      success: true,
      data: webhooks,
      pagination: {
        page: pageNum,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[Webhook GET] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();

    const webhookData: WebhookRequestData = await req.json();

    // 1. Verify webhook HMAC signature FIRST
    const isSignatureValid = verifyWebhookSignature(webhookData);

    if (!isSignatureValid) {
      const clientIP = getClientIP(req);
      const limitKey = `webhook-invalid-${clientIP}`;
      const isAllowed = await webhookLimiter.isAllowed(limitKey);
      if (!isAllowed) {
        return NextResponse.json(
          { success: false, error: 'Too many invalid webhook requests' },
          { status: 429 }
        );
      }

      console.warn('[Webhook] Invalid signature - skipping processing');
      return NextResponse.json({
        success: true,
        message: 'Webhook received',
      });
    }

    // 2. Check if this orderCode belongs to a real invoice in our database
    const rawOrderCode = webhookData.data?.orderCode;
    const orderCodeNum =
      rawOrderCode !== undefined && rawOrderCode !== null
        ? Number(rawOrderCode)
        : NaN;

    const existingInvoice =
      Number.isSafeInteger(orderCodeNum) && orderCodeNum > 0
        ? await Invoice.findOne({ orderCode: orderCodeNum }).lean<{
            amount: number;
            status?: string;
            isReversed?: boolean;
          }>()
        : null;

    // 3. Only treat as PayOS confirmation/test ping if it does NOT match any real invoice in DB
    if (!existingInvoice) {
      const isTestPing =
        !webhookData.data ||
        orderCodeNum === 123 ||
        orderCodeNum === 123456789 ||
        (typeof webhookData.data.description === 'string' &&
          /xac thuc|xác thực|confirm|test|webhook/i.test(webhookData.data.description));

      if (isTestPing) {
        console.log('[Webhook] PayOS test/confirmation ping verified.');
        return NextResponse.json({
          success: true,
          message: 'Webhook URL confirmed successfully',
        });
      }
    }

    // Normalize empty reference to undefined so partial unique index never collides on ""
    const cleanRef =
      typeof webhookData.data?.reference === 'string' && webhookData.data.reference.trim()
        ? webhookData.data.reference.trim()
        : undefined;

    // 4. Deduplicate webhook by reference
    if (cleanRef) {
      const duplicateWebhook = await Webhook.findOne({
        'data.reference': cleanRef,
      }).lean();

      if (duplicateWebhook) {
        return NextResponse.json({
          success: true,
          message: 'Webhook already processed',
        });
      }
    }

    // 5. Persist webhook log (handle unique index race gracefully)
    let savedWebhook;
    try {
      const webhookPayloadData = {
        ...webhookData.data,
        ...(cleanRef ? { reference: cleanRef } : {}),
      };
      if (!cleanRef) {
        delete webhookPayloadData.reference;
      }

      const webhookDoc = new Webhook({
        code: webhookData.code || '00',
        desc: webhookData.desc || 'success',
        success: webhookData.success !== undefined ? webhookData.success : true,
        data: webhookPayloadData,
        signature: webhookData.signature,
        isSignatureValid: true,
      });
      savedWebhook = await webhookDoc.save();
    } catch (saveErr: any) {
      if (saveErr?.code === 11000) {
        return NextResponse.json({
          success: true,
          message: 'Webhook already processed concurrently',
        });
      }
      throw saveErr;
    }

    const isPaymentSuccessful =
      (webhookData.code === '00' || webhookData.code === '0') &&
      webhookData.success !== false;

    if (isPaymentSuccessful && existingInvoice) {
      try {
        // Guard against crediting a manually reversed/clawed-back invoice
        if (existingInvoice.isReversed) {
          console.warn(`[Webhook] Invoice ${orderCodeNum} was reversed by admin; ignoring webhook.`);
          return NextResponse.json({
            success: true,
            message: 'Invoice was reversed by admin',
          });
        }

        // Verify paid amount matches invoice amount
        if (webhookData.data.amount !== existingInvoice.amount) {
          console.error(
            `[Webhook] Paid amount mismatch for orderCode ${orderCodeNum}: paid=${webhookData.data.amount}, expected=${existingInvoice.amount}`
          );

          // Record actualAmountPaid without flipping 'pending' to 'failed' so top-up transfer or Admin manual adjustment can resolve cleanly
          await Invoice.findOneAndUpdate(
            { orderCode: orderCodeNum, status: { $in: ['pending', 'expired'] } },
            { $inc: { actualAmountPaid: Number(webhookData.data.amount) || 0 } }
          );

          // Mark webhook as 'mismatch' and unset expiresAt so forensic proof is preserved permanently!
          await Webhook.findByIdAndUpdate(savedWebhook._id, {
            $set: { status: 'mismatch', updatedAt: new Date() },
            $unset: { expiresAt: 1 },
          });

          (async () => {
            await sendTelegramAlert(
              `<b>⚠️ Cảnh báo lệch số tiền nạp PayOS (Cần kiểm tra)</b>\n` +
                `• <b>Mã hóa đơn:</b> <code>${orderCodeNum}</code>\n` +
                `• <b>Số tiền hóa đơn:</b> ${existingInvoice.amount.toLocaleString('vi-VN')} VNĐ\n` +
                `• <b>Số tiền thực chuyển:</b> ${Number(webhookData.data.amount || 0).toLocaleString('vi-VN')} VNĐ\n` +
                `• <b>Mã tham chiếu:</b> <code>${escapeHtml(cleanRef || 'N/A')}</code>\n` +
                `<i>Hệ thống đã giữ nguyên bằng chứng Webhook và chưa tự cộng tiền.</i>`
            );
          })();

          return NextResponse.json({
            success: true,
            message: 'Payment amount mismatch recorded for review',
          });
        }

        // ATOMIC UPDATE: Allow both 'pending' AND late-settled 'expired' invoices (not reversed) to complete once and only once
        const previousStatus = existingInvoice.status || 'pending';
        const updatedInvoice = await Invoice.findOneAndUpdate(
          {
            orderCode: orderCodeNum,
            status: { $in: ['pending', 'expired'] },
            isReversed: { $ne: true },
            amount: webhookData.data.amount,
          },
          {
            $set: {
              status: 'completed',
              paymentDate: new Date(),
              actualAmountPaid: webhookData.data.amount,
            },
            $unset: { expiresAt: 1 },
          },
          { new: true }
        );

        if (updatedInvoice) {
          let updatedUser;
          try {
            updatedUser = await User.findByIdAndUpdate(
              updatedInvoice.userId,
              { $inc: { balance: updatedInvoice.totalAmount } },
              { new: true }
            );
          } catch (creditErr) {
            // Rollback invoice status so PayOS retry or Cron reconcile can safely credit later
            await Invoice.findByIdAndUpdate(updatedInvoice._id, {
              $set: { status: previousStatus },
              $unset: { paymentDate: 1 },
            });
            throw creditErr;
          }

          if (updatedUser) {
            const balanceAfter = updatedUser.balance;
            const balanceBefore = balanceAfter - updatedInvoice.totalAmount;

            // Record Transaction in Ledger (NOTE: DO NOT mutate user.bonusPercentage here — tier bonus is per-deposit only)
            await Transaction.create({
              userId: updatedUser._id,
              type: 'deposit',
              amount: updatedInvoice.totalAmount,
              status: 'completed',
              method: 'payos',
              relatedOrderId: updatedInvoice._id,
              relatedModel: 'Invoice',
              description: `Nạp tiền tự động PayOS #${updatedInvoice.orderCode} (Gốc: ${updatedInvoice.amount.toLocaleString('vi-VN')}đ, Thưởng: ${updatedInvoice.bonus.toLocaleString('vi-VN')}đ)`,
              balanceBefore,
              balanceAfter,
            });

            await logAction({
              action: 'deposit_webhook',
              actor: updatedUser._id.toString(),
              actorRole: 'customer',
              target: 'transaction',
              targetId: updatedInvoice._id.toString(),
              changes: [
                { field: 'amount', oldValue: 0, newValue: updatedInvoice.amount },
                { field: 'bonus', oldValue: 0, newValue: updatedInvoice.bonus },
                { field: 'totalAmount', oldValue: 0, newValue: updatedInvoice.totalAmount },
                { field: 'balance', oldValue: balanceBefore, newValue: balanceAfter },
              ],
              status: 'success',
            });

            const safeUserStr = escapeHtml(`${updatedUser.fullName} (${updatedUser.email})`);
            (async () => {
              const telegramMessage =
                `<b>✅ Nạp tiền thành công (Tự động)</b>\n` +
                `• <b>Người dùng:</b> ${safeUserStr}\n` +
                `• <b>Mã hóa đơn:</b> <code>${updatedInvoice.orderCode}</code>\n` +
                `• <b>Số tiền nạp:</b> ${updatedInvoice.amount.toLocaleString('vi-VN')} VNĐ\n` +
                `• <b>Tiền thưởng:</b> ${updatedInvoice.bonus.toLocaleString('vi-VN')} VNĐ\n` +
                `• <b>Tổng nhận:</b> ${updatedInvoice.totalAmount.toLocaleString('vi-VN')} VNĐ`;
              await sendTelegramAlert(telegramMessage);
            })();
          } else {
            // Rollback invoice status if user was not found
            await Invoice.findByIdAndUpdate(updatedInvoice._id, {
              $set: { status: previousStatus },
              $unset: { paymentDate: 1 },
            });
            console.error(`[Webhook] User not found for invoice: ${updatedInvoice.userId}`);
          }

          await Webhook.findByIdAndUpdate(savedWebhook._id, {
            $set: { status: 'completed', updatedAt: new Date() },
            $unset: { expiresAt: 1 },
          });

          if (isRedisEnabled && redis) {
            try {
              await redis.set(`payment-status:${orderCodeNum}`, 'done', { ex: 3600 });
            } catch (redisError) {
              console.error('[Webhook] Redis cache set error:', redisError);
            }
          }
        } else {
          console.log(`[Webhook] Invoice ${orderCodeNum} was already processed.`);
        }
      } catch (updateError) {
        console.error('[Webhook] Database update error:', updateError);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Webhook received successfully',
    });
  } catch (error) {
    console.error('[Webhook POST] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
