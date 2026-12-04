import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import Invoice from '@/lib/models/Invoice';
import User from '@/lib/models/User';
import Webhook from '@/lib/models/Webhook';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { sendTelegramAlert } from '@/lib/notifications/telegram';
import { logAction } from '@/lib/utils/logger';
import { acquireLock, releaseLock } from '@/lib/lock';
import { escapeHtml } from '@/lib/utils/html';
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
        const user = await User.findById(decoded.userId).lean<{ role?: string; status?: string }>();
        if (user && user.role === 'admin' && user.status === 'active') {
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
  const lockKey = 'lock:cron:payos-reconcile';
  const lockOwner = await acquireLock(lockKey, 1, 0, 120_000);
  if (!lockOwner) {
    return {
      skipped: true,
      message: 'Another reconciliation job is currently running',
    };
  }

  try {
    const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
    const clientId = process.env.PAYOS_CLIENT_ID;
    const apiKey = process.env.PAYOS_API_KEY;

    if (!checksumKey || !clientId || !apiKey) {
      throw new Error('Cấu hình PayOS trên máy chủ chưa đầy đủ');
    }

    const now = new Date();
    // Mark stale pending PayOS invoices older than 2 hours past expiresAt as expired
    await Invoice.updateMany(
      {
        status: 'pending',
        paymentMethod: 'payos',
        expiresAt: { $lt: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
      },
      { $set: { status: 'expired' } }
    );

    // Check recent pending & recently expired (last 48h) non-reversed PayOS invoices, bounded to 40 per run
    const candidateInvoices = await Invoice.find({
      status: { $in: ['pending', 'expired'] },
      isReversed: { $ne: true },
      paymentMethod: 'payos',
      createdAt: { $gte: new Date(now.getTime() - 48 * 60 * 60 * 1000) },
    })
      .sort({ createdAt: -1 })
      .limit(40);

    const results = {
      checked: candidateInvoices.length,
      completed: 0,
      cancelled: 0,
      failed: 0,
      errors: 0,
      details: [] as any[],
    };

    for (const invoice of candidateInvoices) {
      try {
        const payosRes = await axios.get(
          `https://api-merchant.payos.vn/v2/payment-requests/${invoice.orderCode}`,
          {
            headers: {
              'x-client-id': clientId,
              'x-api-key': apiKey,
            },
            timeout: 8000,
          }
        );

        if (payosRes.data && payosRes.data.code === '00' && payosRes.data.data) {
          const payosData = payosRes.data.data;
          const payosStatus = payosData.status;

          if (payosStatus === 'PAID') {
            // Strictly use amountPaid from PayOS (never fallback to requested amount!)
            const amountPaid = Number(payosData.amountPaid ?? 0);
            if (amountPaid !== invoice.amount) {
              console.error(
                `[PayOS Reconcile Cron] Lệch số tiền cho hóa đơn ${invoice.orderCode}: PayOS=${amountPaid}, Invoice=${invoice.amount}`
              );
              await Invoice.findOneAndUpdate(
                { _id: invoice._id, status: { $in: ['pending', 'expired'] } },
                { $set: { status: 'failed', actualAmountPaid: amountPaid } }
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

            const previousStatus = invoice.status;
            const updatedInvoice = await Invoice.findOneAndUpdate(
              {
                orderCode: invoice.orderCode,
                status: { $in: ['pending', 'expired'] },
                isReversed: { $ne: true },
                amount: amountPaid,
              },
              {
                $set: {
                  status: 'completed',
                  paymentDate: new Date(),
                  actualAmountPaid: amountPaid,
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
                await Invoice.findByIdAndUpdate(updatedInvoice._id, {
                  $set: { status: previousStatus },
                  $unset: { paymentDate: 1 },
                });
                throw creditErr;
              }

              if (updatedUser) {
                const balanceAfter = updatedUser.balance;
                const balanceBefore = balanceAfter - updatedInvoice.totalAmount;

                // NOTE: Do NOT mutate user.bonusPercentage here (tier bonus is per-deposit only)
                await Transaction.create({
                  userId: updatedUser._id,
                  type: 'deposit',
                  amount: updatedInvoice.totalAmount,
                  status: 'completed',
                  method: 'payos',
                  relatedOrderId: updatedInvoice._id,
                  relatedModel: 'Invoice',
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

                const safeUserStr = escapeHtml(`${updatedUser.fullName} (${updatedUser.email})`);
                (async () => {
                  const telegramMessage =
                    `<b>✅ Đối soát nạp tiền thành công (Tự động qua Cron)</b>\n` +
                    `• <b>Người dùng:</b> ${safeUserStr}\n` +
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
                await Invoice.findByIdAndUpdate(updatedInvoice._id, {
                  $set: { status: previousStatus },
                  $unset: { paymentDate: 1 },
                });
                console.error(
                  `[PayOS Reconcile Cron] Không tìm thấy người dùng ${updatedInvoice.userId} cho hóa đơn ${updatedInvoice.orderCode}`
                );
                results.errors++;
              }
            }
          } else if (payosStatus === 'CANCELLED' || payosStatus === 'EXPIRED') {
            if (invoice.status === 'pending') {
              const updatedInvoice = await Invoice.findOneAndUpdate(
                { orderCode: invoice.orderCode, status: 'pending' },
                { $set: { status: 'expired' } },
                { new: true }
              );
              if (updatedInvoice) {
                results.cancelled++;
                results.details.push({ orderCode: invoice.orderCode, status: 'expired' });
              }
            }
          } else {
            results.details.push({ orderCode: invoice.orderCode, status: invoice.status });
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
  } finally {
    await releaseLock(lockKey, lockOwner);
  }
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
