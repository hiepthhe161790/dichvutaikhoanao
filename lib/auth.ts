import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';

const SALT_ROUNDS = 10;

// Hash mật khẩu
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

// Kiểm tra mật khẩu
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Validate email format
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Validate phone format (Việt Nam)
export function isValidPhone(phone: string): boolean {
  if (typeof phone !== 'string') return false;
  const cleaned = phone.replace(/[\s.-]/g, '');
  const phoneRegex = /^(\+84|84|0)(3|5|7|8|9|1[2689])\d{8}$/;
  return phoneRegex.test(cleaned);
}

// Validate password strength
export function isStrongPassword(password: string): boolean {
  // Ít nhất 8 ký tự (tối đa 128 ký tự tránh bcrypt DoS), có chữ hoa, chữ thường, số
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 128 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password)
  );
}

// Sanitize user object (loại bỏ toàn bộ các trường nhạy cảm)
export function sanitizeUser(user: any) {
  const raw = user?.toObject ? user.toObject() : user;
  if (!raw || typeof raw !== 'object') return raw;
  const {
    password: _password,
    resetPasswordCode: _resetPasswordCode,
    resetPasswordExpires: _resetPasswordExpires,
    resetPasswordAttempts: _resetPasswordAttempts,
    apiKey: _apiKey,
    tokenVersion: _tokenVersion,
    ...rest
  } = raw;
  return rest;
}

// Get token from cookies or Authorization header (NextRequest)
export function getTokenFromCookies(request: NextRequest): string | null {
  try {
    const authToken = request.cookies.get('auth_token')?.value;
    if (authToken) {
      return authToken;
    }

    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const bearer = authHeader.slice(7).trim();
      if (bearer) return bearer;
    }

    return null;
  } catch (error) {
    console.error('Error parsing auth token from request:', error);
    return null;
  }
}
