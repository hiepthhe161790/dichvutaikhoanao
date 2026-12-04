import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import Product from '@/lib/models/Product';
import Provider from '@/lib/models/Provider';
import { syncProductStockAndStatus } from '@/lib/utils/product-sync';

// GET /api/admin/product-mappings — Danh sách mapping
export async function GET(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const { searchParams } = new URL(request.url);
    const localProductId = searchParams.get('productId');

    const query: Record<string, unknown> = {};
    if (localProductId && mongoose.Types.ObjectId.isValid(localProductId)) {
      query.localProductId = localProductId;
    }

    const mappings = await ProductProviderMapping.find(query)
      .populate('localProductId', 'title platform')
      .populate('providerId', 'name slug status isHealthy lastKnownBalance')
      .sort({ localProductId: 1, priority: 1 });

    return NextResponse.json({ success: true, data: mappings });
  } catch (error) {
    console.error('GET product mappings error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch mappings' }, { status: 500 });
  }
}

// POST /api/admin/product-mappings — Tạo mapping mới & đồng bộ trạng thái còn hàng
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const body = await request.json();
    const { localProductId, providerId, externalProductId, priority = 1 } = body;

    if (
      !localProductId ||
      !mongoose.Types.ObjectId.isValid(localProductId) ||
      !providerId ||
      !mongoose.Types.ObjectId.isValid(providerId) ||
      typeof externalProductId !== 'string' ||
      !externalProductId.trim()
    ) {
      return NextResponse.json(
        { success: false, error: 'Thiếu hoặc sai định dạng: localProductId, providerId, externalProductId' },
        { status: 400 }
      );
    }

    const [productExists, providerExists] = await Promise.all([
      Product.exists({ _id: localProductId }),
      Provider.exists({ _id: providerId }),
    ]);

    if (!productExists || !providerExists) {
      return NextResponse.json(
        { success: false, error: 'Sản phẩm nội bộ hoặc Nhà cung cấp không tồn tại' },
        { status: 404 }
      );
    }

    const mapping = await ProductProviderMapping.create({
      localProductId,
      providerId,
      externalProductId: externalProductId.trim(),
      priority: Number.isFinite(Number(priority)) ? Math.max(1, Number(priority)) : 1,
      isActive: true,
    });

    await syncProductStockAndStatus(localProductId);

    const populated = await mapping.populate([
      { path: 'localProductId', select: 'title platform' },
      { path: 'providerId', select: 'name slug status' },
    ]);

    return NextResponse.json({ success: true, data: populated }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: 'Mapping này đã tồn tại (sản phẩm + provider trùng)' },
        { status: 409 }
      );
    }
    console.error('POST product mapping error:', error);
    return NextResponse.json({ success: false, error: 'Không thể tạo mapping' }, { status: 500 });
  }
}
