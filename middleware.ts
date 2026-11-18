import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware, adminMiddleware } from './lib/middleware/auth';

export const runtime = 'nodejs';

function nextWithSanitizedHeaders(request: NextRequest): NextResponse {
  const sanitizedHeaders = new Headers(request.headers);
  sanitizedHeaders.delete('x-user-id');
  sanitizedHeaders.delete('x-user-role');
  sanitizedHeaders.delete('x-user-email');
  return NextResponse.next({
    request: {
      headers: sanitizedHeaders,
    },
  });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const method = request.method.toUpperCase();

  // Skip middleware for non-API routes
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Skip JWT auth for auth routes (strip spoofed x-user-* headers)
  if (pathname.startsWith('/api/auth/')) {
    return nextWithSanitizedHeaders(request);
  }

  // Partner API v1 uses X-API-Key / authenticateApiKey inside route handlers
  if (pathname.startsWith('/api/v1/')) {
    return nextWithSanitizedHeaders(request);
  }

  // Cron routes use CRON_SECRET / admin check inside route handlers
  if (pathname.startsWith('/api/cron/') || pathname === '/api/webhooks/cleanup') {
    return nextWithSanitizedHeaders(request);
  }

  // Only allow unauthenticated POST/OPTIONS to /api/webhooks (PayOS webhook callback)
  if (pathname === '/api/webhooks' && (method === 'POST' || method === 'OPTIONS')) {
    return nextWithSanitizedHeaders(request);
  }

  // Public read-only routes (GET / HEAD only)
  const publicRoutes = [
    '/api/products',
    '/api/categories',
    '/api/settings',
    '/api/faq',
    '/api/posts',
    '/api/health',
    '/api/sitemap',
    '/api/service-pricing',
    '/api/bank-accounts',
  ];

  if (
    (method === 'GET' || method === 'HEAD') &&
    publicRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`))
  ) {
    return nextWithSanitizedHeaders(request);
  }

  // Apply admin middleware for admin routes
  if (pathname.startsWith('/api/admin/')) {
    return adminMiddleware(request);
  }

  // Apply auth middleware for all other API routes
  return authMiddleware(request);
}

export const config = {
  matcher: ['/api/:path*'],
};
