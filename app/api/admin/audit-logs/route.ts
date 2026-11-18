import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import AuditLog from '@/lib/models/AuditLog';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/audit-logs - Lấy danh sách nhật ký hoạt động (Chỉ Admin tối cao)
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

    if (decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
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
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;
    const filterRole = searchParams.get('role');
    const filterAction = searchParams.get('action');
    const filterResource = searchParams.get('resource');
    const search = searchParams.get('search')?.trim();

    const query: Record<string, unknown> = {};

    if (filterRole && filterRole !== 'all') {
      query.role = filterRole;
    }

    if (filterAction && filterAction !== 'all') {
      query.action = filterAction;
    }

    if (filterResource && filterResource !== 'all') {
      query.resource = filterResource;
    }

    if (search) {
      const safeRegex = escapeRegex(search);
      query.$or = [
        { email: { $regex: safeRegex, $options: 'i' } },
        { description: { $regex: safeRegex, $options: 'i' } },
      ];
    }

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(query),
      AuditLog.find(query)
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get audit logs API error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve activity logs' },
      { status: 500 }
    );
  }
}
