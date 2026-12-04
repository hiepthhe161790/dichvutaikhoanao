import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { verifyToken } from '../jwt';
import { hasApiAccess, Role } from '../config/permissions';
import { connectDB } from '../db';
import User from '../models/User';
import { getCache, setCache, invalidateCache } from '../cache-helper';

interface VerifiedAuthState {
  status: 'active' | 'blocked' | 'pending';
  role: Role;
  email: string;
  tokenVersion: number;
}

const AUTH_CACHE_TTL_SECONDS = 20;

export function getAuthCacheKey(userId: string): string {
  return `auth-state:${userId}`;
}

export async function invalidateUserAuthCache(userId: string): Promise<void> {
  if (!userId) return;
  await invalidateCache(getAuthCacheKey(userId));
}

async function resolveUserAuthState(
  userId: string
): Promise<{ state: VerifiedAuthState | null; dbUnavailable?: boolean }> {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return { state: null };
  }

  const cacheKey = getAuthCacheKey(userId);
  const cached = await getCache<VerifiedAuthState>(cacheKey);
  if (cached && typeof cached === 'object' && cached.role && cached.status) {
    return { state: cached };
  }

  const conn = await connectDB();
  if (!conn) {
    return { state: null, dbUnavailable: true };
  }

  const dbUser = (await User.findById(userId)
    .select('status role email tokenVersion')
    .lean()) as {
    status?: 'active' | 'blocked' | 'pending';
    role?: Role;
    email?: string;
    tokenVersion?: number;
  } | null;

  if (!dbUser || !dbUser.role || !dbUser.status || !dbUser.email) {
    return { state: null };
  }

  const state: VerifiedAuthState = {
    status: dbUser.status,
    role: dbUser.role,
    email: dbUser.email,
    tokenVersion: dbUser.tokenVersion ?? 0,
  };

  await setCache(cacheKey, state, AUTH_CACHE_TTL_SECONDS);
  return { state };
}

function extractAuthToken(request: NextRequest): string | undefined {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) return bearerToken;
  }
  return request.cookies.get('auth_token')?.value;
}

// Middleware để verify JWT token + kiểm tra trạng thái hoạt động & phiên token từ DB/cache
export async function authMiddleware(request: NextRequest) {
  try {
    const token = extractAuthToken(request);

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized - No token provided',
        },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized - Invalid token',
        },
        { status: 401 }
      );
    }

    const { state, dbUnavailable } = await resolveUserAuthState(decoded.userId);
    if (dbUnavailable) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    if (!state || state.tokenVersion !== (decoded.tokenVersion ?? 0)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.',
        },
        { status: 401 }
      );
    }

    if (state.status !== 'active') {
      return NextResponse.json(
        {
          success: false,
          error: 'Tài khoản của bạn đang bị khóa hoặc tạm ngưng.',
        },
        { status: 403 }
      );
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', decoded.userId);
    requestHeaders.set('x-user-role', state.role);
    requestHeaders.set('x-user-email', state.email);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  } catch (error) {
    console.error('Auth middleware error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Unauthorized - Invalid token',
      },
      { status: 401 }
    );
  }
}

// Middleware để check admin/staff role dựa trên trạng thái DB thực tế
export async function adminMiddleware(request: NextRequest) {
  try {
    const token = extractAuthToken(request);

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized - No token provided',
        },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized - Invalid token',
        },
        { status: 401 }
      );
    }

    const { state, dbUnavailable } = await resolveUserAuthState(decoded.userId);
    if (dbUnavailable) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    if (!state || state.tokenVersion !== (decoded.tokenVersion ?? 0)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.',
        },
        { status: 401 }
      );
    }

    if (state.status !== 'active') {
      return NextResponse.json(
        {
          success: false,
          error: 'Tài khoản của bạn đang bị khóa hoặc tạm ngưng.',
        },
        { status: 403 }
      );
    }

    const role = state.role;
    const { pathname } = request.nextUrl;
    if (!hasApiAccess(role, pathname, request.method)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden - No access to this admin resource',
        },
        { status: 403 }
      );
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', decoded.userId);
    requestHeaders.set('x-user-role', role);
    requestHeaders.set('x-user-email', state.email);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  } catch (error) {
    console.error('Admin middleware error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Unauthorized - Invalid token',
      },
      { status: 401 }
    );
  }
}



