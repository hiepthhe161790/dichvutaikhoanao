import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Product from '@/lib/models/Product';
import Category from '@/lib/models/Category';
import { getCache, setCache } from '@/lib/cache-helper';

// GET /api/products - Lấy danh sách sản phẩm công khai từ MongoDB (có cache, chỉ danh mục active)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform')?.trim() || '';
    const category = searchParams.get('category')?.trim() || '';
    const status = searchParams.get('status')?.trim() || '';
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '10', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10;

    if (category && !mongoose.Types.ObjectId.isValid(category)) {
      return NextResponse.json({ success: false, error: 'Invalid category ID' }, { status: 400 });
    }

    const cacheKey = `products:${platform}:${category}:${status}:${page}:${limit}`;

    try {
      const cachedResponse = await getCache<any>(cacheKey);
      if (cachedResponse) {
        return NextResponse.json(cachedResponse);
      }
    } catch (err) {
      console.error('[Products API] Cache read error:', err);
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const activeCategories = await Category.find({ status: 'active' }).select('_id').lean();
    const activeCatIds = activeCategories.map((c: any) => c._id);

    const query: Record<string, unknown> = {
      category: category
        ? { $in: activeCatIds.filter((id) => id.toString() === category) }
        : { $in: activeCatIds },
    };

    if (platform) query.platform = platform;
    if (status && (status === 'available' || status === 'soldout')) {
      query.status = status;
    }

    const [total, products] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query)
        .select('-importFormat -externalProductMappings')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const responseData = {
      success: true,
      data: products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    try {
      await setCache(cacheKey, responseData, 30);
    } catch (err) {
      console.error('[Products API] Cache write error:', err);
    }

    return NextResponse.json(responseData);
  } catch (error) {
    console.error('[Products API] GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch products' }, { status: 500 });
  }
}

