import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import { syncProductStockAndStatus } from '@/lib/utils/product-sync';

type Ctx = { params: Promise<{ id: string }> };

// PUT /api/admin/product-mappings/[id]
export async function PUT(request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'ID không hợp lệ' }, { status: 400 });
    }
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const body = await request.json();
    const updateSet: Record<string, unknown> = {};
    if (typeof body.externalProductId === 'string' && body.externalProductId.trim()) {
      updateSet.externalProductId = body.externalProductId.trim();
    }
    if (body.priority !== undefined && Number.isFinite(Number(body.priority))) {
      updateSet.priority = Math.max(1, Number(body.priority));
    }
    if (typeof body.isActive === 'boolean') {
      updateSet.isActive = body.isActive;
    }

    const mapping = await ProductProviderMapping.findByIdAndUpdate(
      id,
      { $set: updateSet },
      { new: true }
    ).populate([
      { path: 'localProductId', select: 'title platform' },
      { path: 'providerId', select: 'name slug status' },
    ]);

    if (!mapping) return NextResponse.json({ success: false, error: 'Không tìm thấy' }, { status: 404 });

    const localId = (mapping.localProductId as any)?._id || mapping.localProductId;
    if (localId) {
      await syncProductStockAndStatus(localId);
    }

    return NextResponse.json({ success: true, data: mapping });
  } catch (error) {
    console.error('PUT product mapping error:', error);
    return NextResponse.json({ success: false, error: 'Không thể cập nhật mapping' }, { status: 500 });
  }
}

// DELETE /api/admin/product-mappings/[id]
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'ID không hợp lệ' }, { status: 400 });
    }
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const result = await ProductProviderMapping.findByIdAndDelete(id);
    if (!result) return NextResponse.json({ success: false, error: 'Không tìm thấy' }, { status: 404 });

    if (result.localProductId) {
      await syncProductStockAndStatus(result.localProductId);
    }

    return NextResponse.json({ success: true, message: 'Đã xóa mapping và đồng bộ lại trạng thái sản phẩm' });
  } catch (error) {
    console.error('DELETE product mapping error:', error);
    return NextResponse.json({ success: false, error: 'Không thể xóa mapping' }, { status: 500 });
  }
}
