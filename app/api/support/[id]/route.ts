import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import SupportTicket from '@/lib/models/SupportTicket';

// GET /api/support/[id] - Khách hàng xem chi tiết hội thoại ticket của mình
export async function GET(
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

    const ticket = await SupportTicket.findById(id).populate('assignedTo', 'fullName email');
    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy phiếu hỗ trợ' }, { status: 404 });
    }

    if (userRole !== 'admin' && ticket.userId.toString() !== userId) {
      return NextResponse.json({ success: false, error: 'Không có quyền xem phiếu hỗ trợ này' }, { status: 403 });
    }

    // Đánh dấu đã đọc các phản hồi từ Admin khi chủ sở hữu mở ticket
    if (ticket.userId.toString() === userId) {
      let modified = false;
      for (const msg of ticket.messages) {
        if (msg.senderType === 'admin' && !msg.isRead) {
          msg.isRead = true;
          modified = true;
        }
      }
      if (modified) {
        await ticket.save();
      }
    }

    return NextResponse.json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    console.error('Get support ticket detail error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải chi tiết phiếu hỗ trợ' },
      { status: 500 }
    );
  }
}
