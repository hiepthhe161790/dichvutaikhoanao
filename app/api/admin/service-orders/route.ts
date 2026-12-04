import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import ServiceOrder from '@/lib/models/ServiceOrder';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import mongoose from 'mongoose';
import ServicePricing from '@/lib/models/ServicePricing';
import { resend } from '@/lib/resend';
import { ROLE_POLICIES, Role } from '@/lib/config/permissions';
import { logAdminAction } from '@/lib/admin-logger';
import { escapeHtml } from '@/lib/utils/html';

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/service-orders - Lấy tất cả đơn dịch vụ (Admin / Staff)
export async function GET(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }

    const isAuthorized = decoded.role === 'admin' || decoded.role === 'staff';
    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, error: 'Admin or Staff access required' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const platform = searchParams.get('platform');
    const serviceClass = searchParams.get('serviceClass'); // 'order' hoặc 'buff'
    const userId = searchParams.get('userId');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));
    const search = searchParams.get('search')?.trim();

    const query: Record<string, any> = {};
    if (status && status !== 'all') query.status = status;
    if (platform && platform !== 'all') query.platform = platform;
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      query.userId = new mongoose.Types.ObjectId(userId);
    }

    if (serviceClass === 'order') {
      query.serviceType = { $regex: 'order', $options: 'i' };
    } else if (serviceClass === 'buff') {
      query.serviceType = { $not: { $regex: 'order', $options: 'i' } };
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      const matchedUsers = await User.find({
        $or: [
          { email: { $regex: safeSearch, $options: 'i' } },
          { username: { $regex: safeSearch, $options: 'i' } },
          { fullName: { $regex: safeSearch, $options: 'i' } },
        ],
      })
        .select('_id')
        .lean();
      const userIds = matchedUsers.map((u) => u._id);

      query.$or = [
        { serviceType: { $regex: safeSearch, $options: 'i' } },
        { serverName: { $regex: safeSearch, $options: 'i' } },
        { 'productLinks.url': { $regex: safeSearch, $options: 'i' } },
      ];

      if (mongoose.Types.ObjectId.isValid(search)) {
        query.$or.push({ _id: new mongoose.Types.ObjectId(search) });
      }

      if (userIds.length > 0) {
        query.$or.push({ userId: { $in: userIds } });
      }
    }

    const [total, orders, stats] = await Promise.all([
      ServiceOrder.countDocuments(query),
      ServiceOrder.find(query)
        .populate('userId', 'email username fullName phone balance')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ServiceOrder.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalRevenue: { $sum: '$totalPrice' },
          },
        },
      ]),
    ]);

    const sanitizedStats =
      decoded.role === 'staff'
        ? stats.map((s: any) => ({ _id: s._id, count: s.count, totalRevenue: 0 }))
        : stats;

    return NextResponse.json({
      success: true,
      data: orders,
      stats: sanitizedStats,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get admin service orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch service orders' },
      { status: 500 }
    );
  }
}

// PUT /api/admin/service-orders - Cập nhật đơn hàng nguyên tử (Admin / Staff)
export async function PUT(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }

    const role = decoded.role as Role;
    const isAuthorized = role === 'admin' || role === 'staff';
    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, error: 'Admin or Staff access required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { orderId, status, failureReason, refundAmount, sendEmail, customMessage } = body;

    if (!orderId || !status || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { success: false, error: 'Valid Order ID and status are required' },
        { status: 400 }
      );
    }

    const validStatuses = ['pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Invalid status' },
        { status: 400 }
      );
    }

    const existingOrder = await ServiceOrder.findById(orderId).lean<any>();
    if (!existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    // Chặn cập nhật lại đơn đã ở trạng thái kết thúc hoàn tiền/hủy/thất bại (chống hoàn tiền kép)
    if (
      existingOrder.status === 'refunded' ||
      existingOrder.status === 'cancelled' ||
      existingOrder.status === 'failed' ||
      (existingOrder.refundAmount ?? 0) > 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Đơn hàng này đã ở trạng thái hủy/thất bại/hoàn tiền trước đó, không thể thay đổi để tránh sai lệch ví.',
        },
        { status: 409 }
      );
    }

    const policy = ROLE_POLICIES[role];
    const isTerminalRefundStatus =
      status === 'refunded' || status === 'cancelled' || status === 'failed';

    // Staff chỉ được chuyển hủy/thất bại (kèm hoàn tiền tự động) khi đơn CHƯA hoàn thành; hoàn tiền tùy chỉnh hoặc hoàn đơn đã completed chỉ dành cho Admin
    if (
      status === 'refunded' ||
      (refundAmount !== undefined && Number(refundAmount) > 0) ||
      (isTerminalRefundStatus && existingOrder.status === 'completed')
    ) {
      if (!policy?.actions?.refundServiceOrder) {
        return NextResponse.json(
          {
            success: false,
            error: 'Tài khoản nhân viên không có quyền hoàn tiền tùy chỉnh hoặc hủy đơn đã hoàn thành.',
          },
          { status: 403 }
        );
      }
    }

    let numericRefund = 0;
    if (isTerminalRefundStatus && existingOrder.paymentStatus === 'paid') {
      if (status === 'refunded') {
        numericRefund =
          refundAmount !== undefined && refundAmount !== null && Number(refundAmount) > 0
            ? Number(refundAmount)
            : existingOrder.totalPrice;
      } else {
        // Quy tắc nghiệp vụ Go-Live: Tự động hoàn 100% giá trị đơn vào ví khách khi chuyển sang 'cancelled' hoặc 'failed'
        numericRefund = existingOrder.totalPrice;
      }

      if (
        !Number.isSafeInteger(numericRefund) ||
        numericRefund <= 0 ||
        numericRefund > existingOrder.totalPrice
      ) {
        return NextResponse.json(
          {
            success: false,
            error: `Số tiền hoàn phải là số nguyên dương và không vượt quá tổng giá trị đơn hàng (${existingOrder.totalPrice.toLocaleString('vi-VN')}đ)`,
          },
          { status: 400 }
        );
      }
    }

    const updateFields: Record<string, any> = { status };
    if (status === 'processing' && !existingOrder.processStartedAt) {
      updateFields.processStartedAt = new Date();
    }
    if (status === 'completed' && !existingOrder.processCompletedAt) {
      updateFields.processCompletedAt = new Date();
    }
    if ((status === 'failed' || status === 'cancelled') && failureReason) {
      updateFields.failureReason = String(failureReason).trim().slice(0, 500);
    }
    if (numericRefund > 0) {
      updateFields.refundAmount = numericRefund;
    }

    // Chuyển trạng thái nguyên tử — khóa cứng không cho 2 request song song cùng hoàn tiền
    const order = await ServiceOrder.findOneAndUpdate(
      {
        _id: orderId,
        status: { $nin: ['refunded', 'cancelled', 'failed'] },
        $or: [{ refundAmount: { $exists: false } }, { refundAmount: { $lte: 0 } }],
      },
      { $set: updateFields },
      { new: true }
    );

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Đơn hàng đã được xử lý hủy/hoàn tiền bởi tiến trình khác.' },
        { status: 409 }
      );
    }

    if (numericRefund > 0) {
      const updatedUser = await User.findByIdAndUpdate(
        order.userId,
        [
          {
            $set: {
              balance: { $add: ['$balance', numericRefund] },
              totalSpent: { $max: [0, { $subtract: ['$totalSpent', numericRefund] }] },
            },
          },
        ],
        { new: true }
      );

      if (updatedUser) {
        const balanceAfter = updatedUser.balance;
        const balanceBefore = balanceAfter - numericRefund;
        const reasonSuffix =
          status === 'cancelled'
            ? ' (Đơn bị hủy)'
            : status === 'failed'
            ? ` (Đơn thất bại${failureReason ? `: ${String(failureReason).trim().slice(0, 120)}` : ''})`
            : '';

        await Transaction.create({
          userId: updatedUser._id,
          type: 'refund',
          amount: numericRefund,
          status: 'completed',
          method: 'wallet',
          description: `Hoàn tiền đơn dịch vụ #${order._id.toString().slice(-6).toUpperCase()}${reasonSuffix}`,
          relatedOrderId: order._id,
          relatedModel: 'ServiceOrder',
          balanceBefore,
          balanceAfter,
        });
      }
    }

    if (sendEmail && resend) {
      const user = await User.findById(order.userId).lean<any>();
      if (user && user.email) {
        const pricing = await ServicePricing.findOne({ serviceType: order.serviceType }).lean<any>();
        const serviceName = pricing?.serviceName || order.serviceType;

        sendStatusEmail(
          user.email,
          order._id.toString(),
          status,
          serviceName,
          numericRefund > 0 ? numericRefund : undefined,
          customMessage
        );
      }
    }

    await logAdminAction(request, {
      action: 'update',
      resource: 'service_order',
      resourceId: order._id.toString(),
      description: `Đã cập nhật trạng thái đơn hàng dịch vụ #${order._id.toString().slice(-6).toUpperCase()} sang [${status}]${status === 'failed' ? ` (Lý do: ${failureReason || 'Không ghi rõ'})` : ''}${numericRefund > 0 ? ` (Tự động hoàn ví: ${numericRefund.toLocaleString('vi-VN')}đ)` : ''}.`,
    });

    return NextResponse.json({
      success: true,
      data: order,
      message: 'Order updated successfully',
    });
  } catch (error) {
    console.error('Update service order error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update order' },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/service-orders - Xóa đơn (Admin)
export async function DELETE(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }

    const role = decoded.role as Role;
    const policy = ROLE_POLICIES[role];
    if (!policy?.actions?.deleteServiceOrder) {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn không có quyền thực hiện hành động này.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('id');

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { success: false, error: 'Valid Order ID is required' },
        { status: 400 }
      );
    }

    const existing = await ServiceOrder.findById(orderId).lean<any>();
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy đơn hàng' },
        { status: 404 }
      );
    }

    if (
      existing.paymentStatus === 'paid' &&
      (existing.status === 'pending' || existing.status === 'processing')
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Không thể xóa đơn hàng đã thanh toán đang chờ/đang xử lý. Vui lòng hủy (hoàn tiền) hoặc hoàn thành đơn trước khi xóa.',
        },
        { status: 400 }
      );
    }

    await ServiceOrder.findByIdAndDelete(orderId);

    await logAdminAction(request, {
      action: 'delete',
      resource: 'service_order',
      resourceId: orderId,
      description: `Đã xóa đơn hàng dịch vụ #${orderId.slice(-6).toUpperCase()}.`,
    });

    return NextResponse.json({
      success: true,
      message: 'Order deleted successfully',
    });
  } catch (error) {
    console.error('Delete service order error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete order' },
      { status: 500 }
    );
  }
}

// POST /api/admin/service-orders - Gửi email hỗ trợ thủ công cho khách hàng (Admin / Staff)
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const token = getTokenFromCookies(request);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid token' },
        { status: 401 }
      );
    }

    const isAuthorized = decoded.role === 'admin' || decoded.role === 'staff';
    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, error: 'Admin or Staff access required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action, orderId, subject, message } = body;

    if (action !== 'send-manual-email') {
      return NextResponse.json(
        { success: false, error: 'Invalid action' },
        { status: 400 }
      );
    }

    if (!orderId || !subject || !message || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid required fields' },
        { status: 400 }
      );
    }

    const order = await ServiceOrder.findById(orderId).lean<any>();
    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    const user = await User.findById(order.userId).lean<any>();
    if (!user || !user.email) {
      return NextResponse.json(
        { success: false, error: 'User not found or user email missing' },
        { status: 400 }
      );
    }

    if (!resend) {
      return NextResponse.json(
        { success: false, error: 'Email service (Resend) not configured' },
        { status: 500 }
      );
    }

    const emailSender = process.env.EMAIL_VERIFIED_SENDER || 'noreply@tainguyen247.io.vn';
    const emailName = process.env.EMAIL_NAME || 'Tai nguyen 247';
    const safeEmailName = escapeHtml(emailName);
    const safeUserName = escapeHtml(user.fullName || user.username || 'Khách hàng');
    const safeMessage = escapeHtml(String(message).slice(0, 3000));
    const safeSubject = String(subject).replace(/[\r\n<>]/g, '').trim().slice(0, 150);

    const html = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
        <div style="background-color: #4f46e5; padding: 15px; border-radius: 8px 8px 0 0; text-align: center;">
          <h2 style="color: #ffffff; margin: 0; font-size: 20px;">Email Hỗ Trợ Đơn Hàng</h2>
        </div>
        <div style="padding: 20px 0;">
          <p>Xin chào <strong>${safeUserName}</strong>,</p>
          <p>Ban quản trị hệ thống <strong>${safeEmailName}</strong> gửi tới bạn thông báo hỗ trợ cho đơn hàng dịch vụ #${orderId.slice(-6).toUpperCase()}:</p>
          
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; border-left: 4px solid #4f46e5; margin: 20px 0; font-size: 15px;">
            <p style="margin: 0; white-space: pre-wrap; color: #1f2937; line-height: 1.7;">${safeMessage}</p>
          </div>

          <p>Nếu có bất kỳ thắc mắc nào khác, vui lòng liên hệ bộ phận hỗ trợ khách hàng của chúng tôi.</p>
        </div>
        <div style="border-top: 1px solid #e5e7eb; padding-top: 15px; text-align: center; font-size: 12px; color: #9ca3af;">
          <p>Đây là email gửi trực tiếp từ Ban quản trị hệ thống ${safeEmailName}.</p>
          <p>© 2026 ${safeEmailName}. All rights reserved.</p>
        </div>
      </div>
    `;

    await resend.emails.send({
      from: `"${emailName}" <${emailSender}>`,
      to: user.email,
      subject: `[${emailName}] ${safeSubject}`,
      html,
    });

    await logAdminAction(request, {
      action: 'send_email',
      resource: 'service_order',
      resourceId: orderId,
      description: `Đã gửi email hỗ trợ thủ công tới khách hàng ${user.email} (Tiêu đề: "${subject}").`,
    });

    return NextResponse.json({
      success: true,
      message: 'Support email sent successfully',
    });
  } catch (error: any) {
    console.error('Send manual support email error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to send email' },
      { status: 500 }
    );
  }
}

async function sendStatusEmail(
  userEmail: string,
  orderId: string,
  status: string,
  serviceName: string,
  refundAmount?: number,
  customMessage?: string
) {
  if (!resend) return;

  const emailSender = process.env.EMAIL_VERIFIED_SENDER || 'noreply@tainguyen247.io.vn';
  const emailName = process.env.EMAIL_NAME || 'Tai nguyen 247';

  const statusLabels: Record<string, string> = {
    pending: 'Đang chờ xử lý',
    processing: 'Đang thực hiện',
    completed: 'Hoàn thành thành công',
    cancelled: 'Đã hủy bỏ',
    refunded: 'Đã hoàn tiền',
    failed: 'Thất bại',
  };

  const statusLabel = escapeHtml(statusLabels[status] || status);
  const safeEmailName = escapeHtml(emailName);
  const safeServiceName = escapeHtml(serviceName);
  const safeCustomMessage = customMessage ? escapeHtml(String(customMessage).slice(0, 2000)) : '';
  const subject = `[${emailName}] Thông báo trạng thái đơn hàng dịch vụ #${orderId.slice(-6).toUpperCase()} - ${statusLabels[status] || status}`;

  let refundNotice = '';
  if (refundAmount && refundAmount > 0) {
    refundNotice = `<p style="color: #7c3aed; font-weight: bold;">Số tiền đã được hoàn trả lại ví của bạn: ${refundAmount.toLocaleString('vi-VN')}đ</p>`;
  }

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
      <div style="background-color: #3b82f6; padding: 15px; border-radius: 8px 8px 0 0; text-align: center;">
        <h2 style="color: #ffffff; margin: 0; font-size: 20px;">Cập Nhật Trạng Thái Đơn Hàng</h2>
      </div>
      <div style="padding: 20px 0;">
        <p>Xin chào,</p>
        <p>Hệ thống <strong>${safeEmailName}</strong> xin thông báo đơn hàng dịch vụ của bạn đã có cập nhật mới:</p>
        
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f3f4f6; font-weight: bold; width: 150px;">Mã đơn hàng:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">#${orderId.slice(-6).toUpperCase()}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f3f4f6; font-weight: bold;">Dịch vụ:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f3f4f6;">${safeServiceName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #f3f4f6; font-weight: bold;">Trạng thái mới:</td>
            <td style="padding: 8px; border-bottom: 1px solid #f3f4f6; color: #2563eb; font-weight: bold;">${statusLabel}</td>
          </tr>
        </table>

        ${refundNotice}

        ${
          safeCustomMessage
            ? `
        <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; border-left: 4px solid #3b82f6; margin: 20px 0;">
          <h4 style="margin: 0 0 8px 0; color: #1f2937;">Tin nhắn từ Ban Quản Trị:</h4>
          <p style="margin: 0; font-style: italic; color: #4b5563;">"${safeCustomMessage}"</p>
        </div>
        `
            : ''
        }

        <p>Cảm ơn bạn đã tin tưởng sử dụng dịch vụ của chúng tôi!</p>
      </div>
      <div style="border-top: 1px solid #e5e7eb; padding-top: 15px; text-align: center; font-size: 12px; color: #9ca3af;">
        <p>Đây là email tự động từ hệ thống ${safeEmailName}, vui lòng không phản hồi lại email này.</p>
        <p>© 2026 ${safeEmailName}. All rights reserved.</p>
      </div>
    </div>
  `;

  try {
    await resend.emails.send({
      from: `"${emailName}" <${emailSender}>`,
      to: userEmail,
      subject,
      html,
    });
  } catch (err) {
    console.error('Resend email delivery error:', err);
  }
}
