import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Account from '@/lib/models/Account';
import Product from '@/lib/models/Product';
import { decrypt } from '@/lib/encryption';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { hasApiAccess, Role } from '@/lib/config/permissions';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/accounts?productId=xxx&page=1&limit=50&status=available
export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromCookies(request);
    const decoded = token ? verifyToken(token) : null;
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (!hasApiAccess(decoded.role as Role, '/api/admin/accounts')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '50', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 50;
    const status = searchParams.get('status');
    const search = searchParams.get('search')?.trim();

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid productId' },
        { status: 400 }
      );
    }

    const product = await Product.findById(productId).lean();
    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    const query: Record<string, unknown> = { productId };
    if (status && status !== 'all') {
      query.status = status;
    }

    if (search) {
      const safeRegex = escapeRegex(search);
      query.$or = [
        { username: { $regex: safeRegex, $options: 'i' } },
        { email: { $regex: safeRegex, $options: 'i' } },
        { phone: { $regex: safeRegex, $options: 'i' } },
      ];
    }

    const [total, accountsRaw] = await Promise.all([
      Account.countDocuments(query),
      Account.find(query)
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const accounts = accountsRaw.map((acc: any) => {
      if (acc.password) {
        acc.password = decrypt(acc.password);
      }
      if (acc.emailPassword) {
        acc.emailPassword = decrypt(acc.emailPassword);
      }
      if (acc.raw) {
        acc.raw = decrypt(acc.raw);
      }
      return acc;
    });

    return NextResponse.json({
      success: true,
      data: accounts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get accounts error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get accounts' },
      { status: 500 }
    );
  }
}
