import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

// Get JWT secret and enforce it exists (fail-fast, zero fallback)
function getJWTSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      'JWT_SECRET environment variable is not set. ' +
      'Please set it in your .env or .env.local file before running this application.'
    );
  }
  return secret;
}

const JWT_EXPIRES_IN_REMEMBER = '7d';
const JWT_EXPIRES_IN_SESSION = '24h';
const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days aligned with JWT_EXPIRES_IN_REMEMBER

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  tokenVersion?: number;
}

// Tạo JWT token
export function generateToken(payload: JWTPayload, rememberMe: boolean = true): string {
  const secret = getJWTSecret();
  return jwt.sign(
    {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      tokenVersion: payload.tokenVersion ?? 0,
    },
    secret,
    {
      expiresIn: rememberMe ? JWT_EXPIRES_IN_REMEMBER : JWT_EXPIRES_IN_SESSION,
    }
  );
}

// Xác thực JWT token
export function verifyToken(token: string): JWTPayload | null {
  try {
    const secret = getJWTSecret();
    const decoded = jwt.verify(token, secret) as JWTPayload;
    return decoded;
  } catch (error) {
    console.error('Token verification failed:', error);
    return null;
  }
}

// Lấy token từ cookies (Server Component / Route Handler)
export async function getTokenFromCookies(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get('auth_token')?.value || null;
  } catch (error) {
    console.error('Get token from cookies error:', error);
    return null;
  }
}

// Lưu token vào cookies
export async function setTokenCookie(token: string, rememberMe: boolean = true): Promise<void> {
  try {
    const cookieStore = await cookies();
    const cookieOptions: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'lax';
      path: string;
      maxAge?: number;
    } = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    };

    if (rememberMe) {
      cookieOptions.maxAge = COOKIE_MAX_AGE_SECONDS;
    }

    cookieStore.set('auth_token', token, cookieOptions);
  } catch (error) {
    console.error('Set token cookie error:', error);
  }
}

// Xóa token từ cookies
export async function clearTokenCookie(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.set('auth_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    cookieStore.delete('auth_token');
  } catch (error) {
    console.error('Clear token cookie error:', error);
  }
}
