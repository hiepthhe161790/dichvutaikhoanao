import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import SupportTicket from '@/lib/models/SupportTicket';
import { supportLimiter } from '@/lib/rate-limiter';

// POST /api/support/[id]/reply - Khách hàng phản hồi tiếp vào phiếu hỗ trợ của mình
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const userId = request.headers.get('x-user-id');
    const userRole = request.headers.get('x-user-role');
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Mã phiếu hỗ trợ không hợp lệ' }, { status: 400 });
    }

    const allowed = await supportLimiter.isAllowed(`support-reply:${userId}`);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Bạn gửi phản hồi quá nhanh. Vui lòng thử lại sau ít phút.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const message = typeof body?.message === 'string' ? body.message.trim() : '';

    if (!message) {
      return NextResponse.json({ success: false, error: 'Vui lòng nhập nội dung phản hồi' }, { status: 400 });
    }
    if (message.length > 2000) {
      return NextResponse.json(
        { success: false, error: 'Nội dung phản hồi không vượt quá 2.000 ký tự' },
        { status: 400 }
      );
    }

    const ticket = await SupportTicket.findById(id);
    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy phiếu hỗ trợ' }, { status: 404 });
    }

    if (userRole !== 'admin' && ticket.userId.toString() !== userId) {
      return NextResponse.json({ success: false, error: 'Không có quyền phản hồi phiếu này' }, { status: 403 });
    }

    if (ticket.status === 'closed') {
      return NextResponse.json(
        { success: false, error: 'Phiếu hỗ trợ đã đóng. Vui lòng tạo phiếu mới nếu cần hỗ trợ thêm.' },
        { status: 400 }
      );
    }

    const senderType: 'user' | 'admin' = userRole === 'admin' ? 'admin' : 'user';
    const newMessage = {
      senderId: new mongoose.Types.ObjectId(userId),
      senderType,
      message,
      attachments: [],
      createdAt: new Date(),
      isRead: false,
    };

    ticket.messages.push(newMessage);

    if (senderType === 'admin' && ticket.status === 'open') {
      ticket.status = 'in_progress';
    } else if (senderType === 'user' && ticket.status === 'resolved') {
      ticket.status = 'in_progress';
    }

    await ticket.save();

    return NextResponse.json({
      success: true,
      message: 'Đã gửi phản hồi thành công',
      data: {
        messageId: ticket.messages[ticket.messages.length - 1]._id,
        senderType: newMessage.senderType,
        message: newMessage.message,
        createdAt: newMessage.createdAt,
        ticketStatus: ticket.status,
      },
    });
  } catch (error) {
    console.error('Support customer reply error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể gửi phản hồi phiếu hỗ trợ' },
      { status: 500 }
    );
  }
}
