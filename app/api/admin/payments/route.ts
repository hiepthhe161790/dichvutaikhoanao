import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Invoice from '@/lib/models/Invoice';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { logAction } from '@/lib/utils/logger';

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/payments - Lấy danh sách giao dịch nạp tiền (Admin only)
export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const method = searchParams.get('method');
    const search = searchParams.get('search')?.trim();
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));
    const skip = (page - 1) * limit;

    await connectDB();

    const query: Record<string, any> = {};
    if (status) {
      query.status = status;
    }
    if (method) {
      query.paymentMethod = method;
    }
    if (search) {
      const searchNum = Number(search);
      if (Number.isSafeInteger(searchNum) && /^\d+$/.test(search)) {
        query.orderCode = searchNum;
      } else {
        const safeRegex = escapeRegex(search);
        const matchedUsers = await User.find({
          $or: [
            { email: { $regex: safeRegex, $options: 'i' } },
            { fullName: { $regex: safeRegex, $options: 'i' } },
            { username: { $regex: safeRegex, $options: 'i' } },
          ],
        })
          .select('_id')
          .lean<Array<{ _id: mongoose.Types.ObjectId }>>();
        const userIds = matchedUsers.map((u) => u._id.toString());
        query.userId = { $in: userIds };
      }
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const [total, invoices] = await Promise.all([
      Invoice.countDocuments(query),
      Invoice.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const userIds = invoices.map((inv) => inv.userId).filter((id) => mongoose.Types.ObjectId.isValid(id));
    const users = await User.find({ _id: { $in: userIds } })
      .select('email fullName username')
      .lean();
    const userMap = new Map(users.map((u: any) => [u._id.toString(), u]));

    const transactions = invoices.map((invoice: any) => {
      const user = userMap.get(invoice.userId);
      return {
        id: invoice._id,
        transactionId: invoice._id.toString().slice(-12).toUpperCase(),
        userName: user?.fullName || user?.username || user?.email || 'Unknown',
        userEmail: user?.email || 'Unknown',
        type: 'deposit',
        amount: invoice.amount,
        bonus: invoice.bonus || 0,
        totalAmount: (invoice.amount || 0) + (invoice.bonus || 0),
        status: invoice.status,
        time: new Date(invoice.createdAt).toLocaleString('vi-VN'),
        date: invoice.createdAt,
        description: invoice.description || '',
        orderCode: invoice.orderCode,
        paymentMethod: invoice.paymentMethod || 'payos',
      };
    });

    const [depositStats, completedStats, pendingCount] = await Promise.all([
      Invoice.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            totalDeposit: { $sum: '$amount' },
            totalBonus: { $sum: '$bonus' },
            count: { $sum: 1 },
          },
        },
      ]),
      Invoice.countDocuments({ status: 'completed' }),
      Invoice.countDocuments({ status: 'pending' }),
    ]);

    const stats = {
      totalDeposit: depositStats[0]?.totalDeposit || 0,
      totalBonus: depositStats[0]?.totalBonus || 0,
      totalWithdraw: 0,
      pendingCount,
      completedCount: completedStats,
    };

    return NextResponse.json({
      success: true,
      data: {
        transactions,
        stats,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('Get payments error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch payments data' },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/payments - Cập nhật trạng thái giao dịch nguyên tử (Admin only)
export async function PATCH(request: NextRequest) {
  try {
    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { invoiceId, status } = body;

    if (!invoiceId || !status || !mongoose.Types.ObjectId.isValid(invoiceId)) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid invoiceId / status' },
        { status: 400 }
      );
    }

    const validStatuses = ['pending', 'completed', 'failed'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Invalid status' },
        { status: 400 }
      );
    }

    await connectDB();

    const existingInvoice = await Invoice.findById(invoiceId).lean<any>();
    if (!existingInvoice) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      );
    }

    const oldStatus = existingInvoice.status;
    const newStatus = status as 'pending' | 'completed' | 'failed';
    const creditAmount = (existingInvoice.amount || 0) + (existingInvoice.bonus || 0);

    if (oldStatus === newStatus) {
      const user = await User.findById(existingInvoice.userId).select('email username').lean();
      return NextResponse.json({
        success: true,
        message: 'Invoice status unchanged',
        data: {
          ...existingInvoice,
          userId: user,
        },
      });
    }

    let updatedInvoice;

    if (newStatus === 'completed') {
      // Transition from non-completed -> completed atomically
      updatedInvoice = await Invoice.findOneAndUpdate(
        { _id: invoiceId, status: { $ne: 'completed' } },
        {
          $set: { status: 'completed', paymentDate: new Date() },
          $unset: { expiresAt: 1 },
        },
        { new: true }
      );

      if (!updatedInvoice) {
        return NextResponse.json(
          { success: false, error: 'Hóa đơn này đã được duyệt trước đó bởi tiến trình khác' },
          { status: 409 }
        );
      }

      const updatedUser = await User.findByIdAndUpdate(
        existingInvoice.userId,
        { $inc: { balance: creditAmount } },
        { new: true }
      );

      if (updatedUser) {
        const balanceAfter = updatedUser.balance;
        const balanceBefore = balanceAfter - creditAmount;

        await Transaction.create({
          userId: updatedUser._id,
          type: 'deposit',
          amount: creditAmount,
          status: 'completed',
          method: existingInvoice.paymentMethod === 'manual' ? 'manual' : 'payos',
          description: `Admin duyệt hóa đơn nạp tiền #${existingInvoice.orderCode}`,
          balanceBefore,
          balanceAfter,
        });
      }
    } else if (oldStatus === 'completed') {
      // Reversing a completed invoice: first ensure user has sufficient balance to deduct
      const updatedUser = await User.findOneAndUpdate(
        { _id: existingInvoice.userId, balance: { $gte: creditAmount } },
        { $inc: { balance: -creditAmount } },
        { new: true }
      );

      if (!updatedUser) {
        return NextResponse.json(
          {
            success: false,
            error: 'Không thể hoàn tác hóa đơn đã duyệt vì người dùng không còn đủ số dư khả dụng trong ví.',
          },
          { status: 400 }
        );
      }

      updatedInvoice = await Invoice.findOneAndUpdate(
        { _id: invoiceId, status: 'completed' },
        { $set: { status: newStatus }, $unset: { paymentDate: 1 } },
        { new: true }
      );

      if (!updatedInvoice) {
        // Rollback balance deduction if invoice state changed concurrently
        await User.findByIdAndUpdate(existingInvoice.userId, {
          $inc: { balance: creditAmount },
        });
        return NextResponse.json(
          { success: false, error: 'Trạng thái hóa đơn đã thay đổi đồng thời' },
          { status: 409 }
        );
      }

      const balanceAfter = updatedUser.balance;
      const balanceBefore = balanceAfter + creditAmount;

      await Transaction.create({
        userId: updatedUser._id,
        type: 'withdraw',
        amount: creditAmount,
        status: 'completed',
        method: 'system',
        description: `Thu hồi số dư do Admin chuyển hóa đơn #${existingInvoice.orderCode} từ completed sang ${newStatus}`,
        balanceBefore,
        balanceAfter,
      });
    } else {
      // Transition between pending <-> failed
      updatedInvoice = await Invoice.findOneAndUpdate(
        { _id: invoiceId, status: oldStatus },
        { $set: { status: newStatus } },
        { new: true }
      );

      if (!updatedInvoice) {
        return NextResponse.json(
          { success: false, error: 'Trạng thái hóa đơn đã thay đổi đồng thời' },
          { status: 409 }
        );
      }
    }

    await logAction({
      action: `admin_payment_update_${newStatus}`,
      actor: decoded.userId,
      actorRole: 'admin',
      target: 'transaction',
      targetId: invoiceId,
      changes: [{ field: 'status', oldValue: oldStatus, newValue: newStatus }],
      status: 'success',
    });

    const user = await User.findById(updatedInvoice.userId).select('email username').lean();

    return NextResponse.json({
      success: true,
      message: 'Invoice status updated successfully',
      data: {
        ...updatedInvoice.toObject(),
        userId: user,
      },
    });
  } catch (error) {
    console.error('Update payment error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update payment status' },
      { status: 500 }
    );
  }
}
