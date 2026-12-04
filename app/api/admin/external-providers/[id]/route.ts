import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Provider from '@/lib/models/Provider';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import { encrypt } from '@/lib/crypto';
import { validateSafeExternalUrlWithDns } from '@/lib/integrations/engine';
import { syncProductStockAndStatus } from '@/lib/utils/product-sync';

type Ctx = { params: Promise<{ id: string }> };

// GET /api/admin/external-providers/[id]
export async function GET(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'ID không hợp lệ' }, { status: 400 });
  }
  const conn = await connectDB();
  if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

  const provider = await Provider.findById(id).select('-authValue');
  if (!provider) return NextResponse.json({ success: false, error: 'Không tìm thấy' }, { status: 404 });

  return NextResponse.json({ success: true, data: provider });
}

// PUT /api/admin/external-providers/[id] — Cập nhật có whitelist & kiểm tra SSRF
export async function PUT(request: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'ID không hợp lệ' }, { status: 400 });
    }
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (typeof body.name === 'string' && body.name.trim()) updateData.name = body.name.trim();
    if (typeof body.description === 'string') updateData.description = body.description.trim();
    if (typeof body.baseUrl === 'string' && body.baseUrl.trim()) {
      const trimmedUrl = body.baseUrl.trim();
      try {
        await validateSafeExternalUrlWithDns(trimmedUrl);
      } catch (ssrfErr: any) {
        return NextResponse.json(
          { success: false, error: ssrfErr?.message || 'baseUrl không hợp lệ hoặc bị chặn SSRF' },
          { status: 400 }
        );
      }
      updateData.baseUrl = trimmedUrl;
    }
    if (typeof body.authType === 'string' && ['query_param', 'header_bearer', 'header_custom', 'basic'].includes(body.authType)) {
      updateData.authType = body.authType;
    }
    if (typeof body.authParamName === 'string' && body.authParamName.trim()) {
      updateData.authParamName = body.authParamName.trim();
    }
    if (typeof body.authValue === 'string' && body.authValue.trim()) {
      updateData.authValue = encrypt(body.authValue.trim());
    }
    if (body.endpoints && typeof body.endpoints === 'object') {
      updateData.endpoints = body.endpoints;
    }
    if (body.buyConfig && typeof body.buyConfig === 'object') {
      updateData.buyConfig = body.buyConfig;
    }
    if (body.responseMap && typeof body.responseMap === 'object') {
      updateData.responseMap = body.responseMap;
    }
    if (body.requestsPerMinute !== undefined && Number(body.requestsPerMinute) > 0) {
      updateData.requestsPerMinute = Number(body.requestsPerMinute);
    }
    if (body.lowBalanceAlert !== undefined) {
      updateData.lowBalanceAlert = Number(body.lowBalanceAlert) || 0;
    }
    if (typeof body.status === 'string' && ['active', 'inactive', 'testing'].includes(body.status)) {
      updateData.status = body.status;
    }

    const provider = await Provider.findByIdAndUpdate(id, { $set: updateData }, { new: true }).select('-authValue');
    if (!provider) return NextResponse.json({ success: false, error: 'Không tìm thấy' }, { status: 404 });

    // Đồng bộ lại trạng thái còn hàng/hết hàng cho các sản phẩm đang gắn mapping tới provider này
    if (updateData.status !== undefined) {
      const affectedProductIds = await ProductProviderMapping.distinct('localProductId', { providerId: id });
      await Promise.all(affectedProductIds.map((pid) => syncProductStockAndStatus(pid)));
    }

    return NextResponse.json({ success: true, data: provider });
  } catch (error) {
    console.error('PUT external provider error:', error);
    return NextResponse.json({ success: false, error: 'Không thể cập nhật provider' }, { status: 500 });
  }
}

// DELETE /api/admin/external-providers/[id]
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'ID không hợp lệ' }, { status: 400 });
    }
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const affectedProductIds = await ProductProviderMapping.distinct('localProductId', { providerId: id });
    await ProductProviderMapping.deleteMany({ providerId: id });

    const result = await Provider.findByIdAndDelete(id);
    if (!result) return NextResponse.json({ success: false, error: 'Không tìm thấy' }, { status: 404 });

    await Promise.all(affectedProductIds.map((pid) => syncProductStockAndStatus(pid)));

    return NextResponse.json({ success: true, message: 'Đã xóa provider và đồng bộ lại tồn kho sản phẩm' });
  } catch (error) {
    console.error('DELETE external provider error:', error);
    return NextResponse.json({ success: false, error: 'Không thể xóa provider' }, { status: 500 });
  }
}
