import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Product from '@/lib/models/Product';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { hasApiAccess, Role } from '@/lib/config/permissions';
import { invalidateCacheByPrefix } from '@/lib/cache-helper';
import { logAdminAction } from '@/lib/admin-logger';

const VALID_PLATFORMS = new Set(['tiktok', 'shopee', 'lazada', 'gmail', 'hotmail']);
const VALID_STATUSES = new Set(['available', 'soldout']);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveRole(request: NextRequest): Role | null {
  const headerRole = request.headers.get('x-user-role') as Role | null;
  if (headerRole) return headerRole;
  const token = getTokenFromCookies(request);
  const decoded = token ? verifyToken(token) : null;
  return (decoded?.role as Role) || null;
}

function verifyAdminRequest(request: NextRequest, allowReadOnlyStaff = false) {
  const role = resolveRole(request);
  if (!role) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (allowReadOnlyStaff && hasApiAccess(role, '/api/admin/products', 'GET')) {
    return null;
  }
  if (role !== 'admin') {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }
  return null;
}

// GET /api/admin/products - Lấy danh sách sản phẩm từ MongoDB (Admin & Staff read-only cho dropdown kho)
export async function GET(request: NextRequest) {
  try {
    const authError = verifyAdminRequest(request, true);
    if (authError) return authError;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform');
    const category = searchParams.get('category');
    const status = searchParams.get('status');
    const search = searchParams.get('search')?.trim();
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 1000) : 20;

    const query: Record<string, unknown> = {};
    if (platform && VALID_PLATFORMS.has(platform)) query.platform = platform;
    if (category && mongoose.Types.ObjectId.isValid(category)) query.category = category;
    if (status && VALID_STATUSES.has(status)) query.status = status;
    if (search) {
      query.title = { $regex: escapeRegex(search), $options: 'i' };
    }

    const [total, products] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Admin GET products error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch products' }, { status: 500 });
  }
}

// POST /api/admin/products - Tạo sản phẩm mới
export async function POST(request: NextRequest) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const body = await request.json();
    const { platform, category, title, description, price, status, importFormat, image } = body;

    if (typeof platform !== 'string' || !VALID_PLATFORMS.has(platform)) {
      return NextResponse.json({ success: false, error: 'Invalid or missing platform' }, { status: 400 });
    }
    if (typeof category !== 'string' || !mongoose.Types.ObjectId.isValid(category)) {
      return NextResponse.json({ success: false, error: 'Invalid or missing category' }, { status: 400 });
    }
    if (typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ success: false, error: 'Missing required field: title' }, { status: 400 });
    }
    if (typeof description !== 'string' || !description.trim()) {
      return NextResponse.json({ success: false, error: 'Missing required field: description' }, { status: 400 });
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return NextResponse.json({ success: false, error: 'Invalid price' }, { status: 400 });
    }

    const productStatus =
      typeof status === 'string' && VALID_STATUSES.has(status) ? status : 'available';

    const product = await Product.create({
      platform,
      category,
      title: title.trim(),
      description: description.trim(),
      price: Math.floor(numericPrice),
      status: productStatus,
      ...(typeof importFormat === 'string' && importFormat.trim()
        ? { importFormat: importFormat.trim() }
        : {}),
      ...(typeof image === 'string' && image.trim() ? { image: image.trim() } : {}),
    });

    await invalidateCacheByPrefix('products:');
    await logAdminAction(request, {
      action: 'create',
      resource: 'product',
      resourceId: product._id.toString(),
      description: `Đã tạo sản phẩm mới [${product.title}] (${product.price.toLocaleString('vi-VN')}đ).`,
    });

    return NextResponse.json(
      { success: true, message: 'Product created successfully', data: product },
      { status: 201 }
    );
  } catch (error) {
    console.error('Admin POST product error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create product' }, { status: 500 });
  }
}
