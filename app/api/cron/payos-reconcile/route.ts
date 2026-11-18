import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import Invoice from '@/lib/models/Invoice';
import User from '@/lib/models/User';
import Webhook from '@/lib/models/Webhook';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { calculateBonusPercentage } from '@/lib/utils/bonus-utils';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { logAction } from '@/lib/utils/logger';
import axios from 'axios';

export const dynamic = 'force-dynamic';

function verifySecretConstantTime(provided: string, expected: string): boolean {
  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.byteLength !== bufB.byteLength) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function checkAuth(req: NextRequest): Promise<boolean> {
  const authHeader = req.headers.get('authorization') || '';
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && verifySecretConstantTime(authHeader, `Bearer ${cronSecret}`)) {
    return true;
  }

  const token = getTokenFromCookies(req);
  if (token) {
    try {
      const decoded = verifyToken(token);
      if (decoded && decoded.userId) {
        const user = await User.findById(decoded.userId).lean<{ role?: string }>();
        if (user && user.role === 'admin') {
          return true;
        }
      }
    } catch (err) {
      console.warn('[PayOS Reconcile Cron] Admin auth check failed:', err);
    }
  }

  return false;
}

async function runReconciliation() {
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
  const clientId = process.env.PAYOS_CLIENT_ID;
  const apiKey = process.env.PAYOS_API_KEY;

  if (!checksumKey || !clientId || !apiKey) {
    throw new Error('Cấu hình PayOS trên máy chủ chưa đầy đủ');
  }

  const pendingInvoices = await Invoice.find({
    status: 'pending',
    paymentMethod: 'payos',
    createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
  });

  const results = {
    checked: pendingInvoices.length,
    completed: 0,
    cancelled: 0,
    failed: 0,
    errors: 0,
    details: [] as any[],
  };

  for (const invoice of pendingInvoices) {
    try {
      const payosRes = await axios.get(
        `https://api-merchant.payos.vn/v2/payment-requests/${invoice.orderCode}`,
        {
          headers: {
            'x-client-id': clientId,
            'x-api-key': apiKey,
          },
          timeout: 10000,
        }
      );

      if (payosRes.data && payosRes.data.code === '00' && payosRes.data.data) {
        const payosData = payosRes.data.data;
        const payosStatus = payosData.status;

        if (payosStatus === 'PAID') {
          const amountPaid = Number(payosData.amountPaid ?? payosData.amount ?? 0);
          if (amountPaid !== invoice.amount) {
            console.error(
              `[PayOS Reconcile Cron] Lệch số tiền cho hóa đơn ${invoice.orderCode}: PayOS=${amountPaid}, Invoice=${invoice.amount}`
            );
            await Invoice.findOneAndUpdate(
              { orderCode: invoice.orderCode, status: 'pending' },
              { $set: { status: 'failed' } }
            );
            results.failed++;
            results.details.push({
              orderCode: invoice.orderCode,
              status: 'amount_mismatch',
              expected: invoice.amount,
              paid: amountPaid,
            });
            (async () => {
              await sendTelegramAlert(
                `<b>⚠️ Cảnh báo lệch số tiền đối soát PayOS</b>\n` +
                  `• <b>Mã hóa đơn:</b> <code>${invoice.orderCode}</code>\n` +
                  `• <b>Số tiền hóa đơn:</b> ${invoice.amount.toLocaleString('vi-VN')} VNĐ\n` +
                  `• <b>Số tiền PayOS ghi nhận:</b> ${amountPaid.toLocaleString('vi-VN')} VNĐ`
              );
            })();
            continue;
          }

          // Atomic status transition
          const updatedInvoice = await Invoice.findOneAndUpdate(
            { orderCode: invoice.orderCode, status: 'pending', amount: amountPaid },
            {
              $set: { status: 'completed', paymentDate: new Date() },
              $unset: { expiresAt: 1 },
            },
            { new: true }
          );

          if (updatedInvoice) {
            const updatedUser = await User.findByIdAndUpdate(
              updatedInvoice.userId,
              { $inc: { balance: updatedInvoice.totalAmount } },
              { new: true }
            );

            if (updatedUser) {
              const balanceAfter = updatedUser.balance;
              const balanceBefore = balanceAfter - updatedInvoice.totalAmount;

              if (!updatedUser.bonusPercentage || updatedUser.bonusPercentage === 0) {
                const computedBonus = calculateBonusPercentage(updatedInvoice.amount);
                if (computedBonus > 0) {
                  await User.findByIdAndUpdate(updatedUser._id, {
                    $set: { bonusPercentage: computedBonus },
                  });
                }
              }

              await Transaction.create({
                userId: updatedUser._id,
                type: 'deposit',
                amount: updatedInvoice.totalAmount,
                status: 'completed',
                method: 'payos',
                description: `Đối soát nạp tiền PayOS #${updatedInvoice.orderCode} (Gốc: ${updatedInvoice.amount.toLocaleString('vi-VN')}đ, Thưởng: ${updatedInvoice.bonus.toLocaleString('vi-VN')}đ)`,
                balanceBefore,
                balanceAfter,
              });

              await logAction({
                action: 'deposit_reconcile_cron',
                actor: updatedUser._id.toString(),
                actorRole: 'system',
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

              (async () => {
                const telegramMessage =
                  `<b>✅ Đối soát nạp tiền thành công (Tự động qua Cron)</b>\n` +
                  `• <b>Người dùng:</b> ${updatedUser.fullName} (${updatedUser.email})\n` +
                  `• <b>Mã hóa đơn:</b> <code>${updatedInvoice.orderCode}</code>\n` +
                  `• <b>Số tiền nạp:</b> ${updatedInvoice.amount.toLocaleString('vi-VN')} VNĐ\n` +
                  `• <b>Tiền thưởng:</b> ${updatedInvoice.bonus.toLocaleString('vi-VN')} VNĐ\n` +
                  `• <b>Tổng nhận:</b> ${updatedInvoice.totalAmount.toLocaleString('vi-VN')} VNĐ\n` +
                  `<i>Trạng thái: Được đối soát thành công từ hệ thống Cronjob.</i>`;
                await sendTelegramAlert(telegramMessage);
              })();

              results.completed++;
              results.details.push({
                orderCode: updatedInvoice.orderCode,
                status: 'completed',
                amount: updatedInvoice.amount,
              });

              const firstTx = payosData.transactions?.[0] || {};
              const webhook = new Webhook({
                code: '00',
                desc: 'success',
                success: true,
                data: {
                  accountNumber: firstTx.accountNumber || '',
                  amount: amountPaid,
                  description: firstTx.description || updatedInvoice.description,
                  reference: firstTx.reference || `RECONCILE-${updatedInvoice.orderCode}`,
                  transactionDateTime: firstTx.transactionDateTime || new Date().toISOString(),
                  orderCode: updatedInvoice.orderCode,
                  paymentLinkId: payosData.id,
                },
                signature: 'reconciled_by_cron',
                isSignatureValid: true,
                status: 'completed',
                expiresAt: undefined,
              });
              await webhook
                .save()
                .catch((e: any) => console.error('[PayOS Reconcile Cron] Lỗi lưu webhook log:', e));
            } else {
              console.error(
                `[PayOS Reconcile Cron] Không tìm thấy người dùng ${updatedInvoice.userId} cho hóa đơn ${updatedInvoice.orderCode}`
              );
              results.errors++;
            }
          }
        } else if (payosStatus === 'CANCELLED' || payosStatus === 'EXPIRED') {
          const updatedInvoice = await Invoice.findOneAndUpdate(
            { orderCode: invoice.orderCode, status: 'pending' },
            { $set: { status: 'failed' } },
            { new: true }
          );
          if (updatedInvoice) {
            results.cancelled++;
            results.details.push({ orderCode: invoice.orderCode, status: 'failed' });
          }
        } else {
          results.details.push({ orderCode: invoice.orderCode, status: 'still_pending' });
        }
      } else {
        results.errors++;
      }
    } catch (err: any) {
      console.error(
        `[PayOS Reconcile Cron] Lỗi khi đối soát hóa đơn ${invoice.orderCode}:`,
        err.response?.data || err.message
      );
      results.errors++;
      results.details.push({
        orderCode: invoice.orderCode,
        status: 'error',
        error: err.message,
      });
    }
  }

  return results;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();
    const authorized = await checkAuth(req);
    if (!authorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const results = await runReconciliation();
    return NextResponse.json({ success: true, ...results });
  } catch (error: any) {
    console.error('[PayOS Reconcile Cron] GET Handler Error:', error);
    return NextResponse.json({ success: false, error: 'Reconciliation failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await connectDB();
    const authorized = await checkAuth(req);
    if (!authorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const results = await runReconciliation();
    return NextResponse.json({ success: true, ...results });
  } catch (error: any) {
    console.error('[PayOS Reconcile Cron] POST Handler Error:', error);
    return NextResponse.json({ success: false, error: 'Reconciliation failed' }, { status: 500 });
  }
}
