import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Product from '@/lib/models/Product';
import Account from '@/lib/models/Account';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { invalidateCacheByPrefix } from '@/lib/cache-helper';
import { logAdminAction } from '@/lib/admin-logger';

const VALID_PLATFORMS = new Set(['tiktok', 'shopee', 'lazada', 'gmail', 'hotmail']);
const VALID_STATUSES = new Set(['available', 'soldout']);

function verifyAdminRequest(request: NextRequest) {
  const token = getTokenFromCookies(request);
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (decoded.role !== 'admin') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }
  return null;
}

// GET /api/admin/products/[id] - Lấy chi tiết sản phẩm từ MongoDB
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid product ID' }, { status: 400 });
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const product = await Product.findById(id).lean();
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: product });
  } catch (error) {
    console.error('Admin GET product error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch product' }, { status: 500 });
  }
}

// PUT /api/admin/products/[id] - Cập nhật sản phẩm (whitelist trường)
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid product ID' }, { status: 400 });
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (body.platform !== undefined) {
      if (typeof body.platform !== 'string' || !VALID_PLATFORMS.has(body.platform)) {
        return NextResponse.json({ success: false, error: 'Invalid platform' }, { status: 400 });
      }
      updateData.platform = body.platform;
    }

    if (body.category !== undefined) {
      if (typeof body.category !== 'string' || !mongoose.Types.ObjectId.isValid(body.category)) {
        return NextResponse.json({ success: false, error: 'Invalid category ID' }, { status: 400 });
      }
      updateData.category = body.category;
    }

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim()) {
        return NextResponse.json({ success: false, error: 'Invalid title' }, { status: 400 });
      }
      updateData.title = body.title.trim();
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string' || !body.description.trim()) {
        return NextResponse.json({ success: false, error: 'Invalid description' }, { status: 400 });
      }
      updateData.description = body.description.trim();
    }

    if (body.price !== undefined) {
      const numericPrice = Number(body.price);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return NextResponse.json({ success: false, error: 'Invalid price' }, { status: 400 });
      }
      updateData.price = Math.floor(numericPrice);
    }

    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
        return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
      }
      updateData.status = body.status;
    }

    if (body.importFormat !== undefined) {
      if (typeof body.importFormat !== 'string') {
        return NextResponse.json({ success: false, error: 'Invalid importFormat' }, { status: 400 });
      }
      updateData.importFormat = body.importFormat.trim();
    }

    if (body.image !== undefined) {
      if (typeof body.image !== 'string') {
        return NextResponse.json({ success: false, error: 'Invalid image' }, { status: 400 });
      }
      updateData.image = body.image.trim();
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid fields provided for update' },
        { status: 400 }
      );
    }

    const product = await Product.findByIdAndUpdate(id, { $set: updateData }, { new: true });
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    await invalidateCacheByPrefix('products:');
    await logAdminAction(request, {
      action: 'update',
      resource: 'product',
      resourceId: id,
      description: `Đã cập nhật sản phẩm [${product.title}].`,
    });

    return NextResponse.json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    console.error('Admin PUT product error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update product' }, { status: 500 });
  }
}

// DELETE /api/admin/products/[id] - Xóa sản phẩm
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid product ID' }, { status: 400 });
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const availableStockCount = await Account.countDocuments({ productId: id, status: 'available' });
    if (availableStockCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Sản phẩm còn ${availableStockCount} tài khoản chưa bán trong kho. Vui lòng xóa kho hoặc chuyển sang hết hàng trước khi xóa sản phẩm.`,
        },
        { status: 400 }
      );
    }

    await ProductProviderMapping.deleteMany({ localProductId: id });
    const product = await Product.findByIdAndDelete(id);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    await invalidateCacheByPrefix('products:');
    await logAdminAction(request, {
      action: 'delete',
      resource: 'product',
      resourceId: id,
      description: `Đã xóa sản phẩm [${product.title}].`,
    });

    return NextResponse.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Admin DELETE product error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete product' }, { status: 500 });
  }
}
