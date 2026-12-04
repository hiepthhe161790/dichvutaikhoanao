import { redis, isRedisEnabled } from './redis';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const MAX_LOCAL_STORE_SIZE = 10_000;

class SimpleRateLimiter {
  private store: Map<string, RateLimitEntry> = new Map();
  private maxAttempts: number;
  private windowMs: number;

  constructor(maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;

    if (typeof window === 'undefined' && !isRedisEnabled) {
      const timer = setInterval(() => this.cleanup(), 5 * 60 * 1000);
      timer.unref?.();
    }
  }

  async isAllowed(key: string): Promise<boolean> {
    if (isRedisEnabled && redis) {
      try {
        const redisKey = `rate-limit:${key}`;
        const ttlSeconds = Math.ceil(this.windowMs / 1000);

        // Atomic increment first to eliminate race conditions
        const count = await redis.incr(redisKey);
        if (count === 1) {
          await redis.expire(redisKey, ttlSeconds);
        } else {
          const ttl = await redis.ttl(redisKey);
          if (ttl < 0) {
            await redis.expire(redisKey, ttlSeconds);
          }
        }

        return count <= this.maxAttempts;
      } catch (error) {
        console.error('[RateLimiter] Redis error, falling back to local memory:', error);
      }
    }

    // Local Memory Fallback with bounded map size
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || now > entry.resetTime) {
      if (this.store.size >= MAX_LOCAL_STORE_SIZE && !this.store.has(key)) {
        this.cleanup();
        if (this.store.size >= MAX_LOCAL_STORE_SIZE) {
          const oldestKey = this.store.keys().next().value;
          if (oldestKey !== undefined) {
            this.store.delete(oldestKey);
          }
        }
      }

      this.store.set(key, {
        count: 1,
        resetTime: now + this.windowMs,
      });
      return true;
    }

    if (entry.count < this.maxAttempts) {
      entry.count++;
      return true;
    }

    return false;
  }

  async getRemaining(key: string): Promise<number> {
    if (isRedisEnabled && redis) {
      try {
        const redisKey = `rate-limit:${key}`;
        const current = await redis.get<number>(redisKey);
        if (current === null) return this.maxAttempts;
        return Math.max(0, this.maxAttempts - current);
      } catch (error) {
        console.error('[RateLimiter] Redis getRemaining error:', error);
      }
    }

    const entry = this.store.get(key);
    if (!entry || Date.now() > entry.resetTime) {
      return this.maxAttempts;
    }
    return Math.max(0, this.maxAttempts - entry.count);
  }

  async getResetTime(key: string): Promise<number> {
    if (isRedisEnabled && redis) {
      try {
        const redisKey = `rate-limit:${key}`;
        const ttl = await redis.ttl(redisKey);
        if (ttl <= 0) return Date.now() + this.windowMs;
        return Date.now() + ttl * 1000;
      } catch (error) {
        console.error('[RateLimiter] Redis getResetTime error:', error);
      }
    }

    const entry = this.store.get(key);
    if (!entry) return Date.now() + this.windowMs;
    return entry.resetTime;
  }

  async reset(key: string): Promise<void> {
    if (isRedisEnabled && redis) {
      try {
        await redis.del(`rate-limit:${key}`);
        return;
      } catch (error) {
        console.error('[RateLimiter] Redis reset error:', error);
      }
    }
    this.store.delete(key);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetTime) {
        this.store.delete(key);
      }
    }
  }
}

export const loginLimiter = new SimpleRateLimiter(5, 15 * 60 * 1000); // 5 attempts per 15 minutes per IP+Account
export const loginIpLimiter = new SimpleRateLimiter(20, 15 * 60 * 1000); // 20 attempts per 15 minutes per IP (anti password spraying)
export const registerLimiter = new SimpleRateLimiter(3, 15 * 60 * 1000); // 3 registrations per 15 minutes
export const forgotPasswordLimiter = new SimpleRateLimiter(5, 15 * 60 * 1000); // 5 attempts per 15 minutes
export const supportLimiter = new SimpleRateLimiter(10, 15 * 60 * 1000); // 10 tickets/replies per 15 minutes
export const apiKeyLimiter = new SimpleRateLimiter(5, 15 * 60 * 1000); // 5 API key rotations per 15 minutes
export const webhookLimiter = new SimpleRateLimiter(30, 60 * 1000); // 30 invalid attempts per minute
export const apiLimiter = new SimpleRateLimiter(100, 60 * 1000); // 100 per minute

/**
 * Helper to extract trusted client IP from request without trusting spoofable X-Real-IP
 * or spoofed CF-Connecting-IP on direct *.onrender.com requests.
 */
export function getClientIP(request: Request): string {
  const host = (request.headers.get('host') || '').toLowerCase();
  const cfIP = request.headers.get('cf-connecting-ip');
  const cfRay = request.headers.get('cf-ray');

  // Only trust CF-Connecting-IP when request comes through Cloudflare proxy (not direct .onrender.com origin)
  if (
    cfIP &&
    cfRay &&
    !host.endsWith('.onrender.com') &&
    process.env.TRUST_CLOUDFLARE !== 'false'
  ) {
    return cfIP.trim();
  }

  // Standard reverse proxies (Render, Nginx, AWS ALB) append the true client socket IP at the end of X-Forwarded-For
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded.split(',').map((ip) => ip.trim()).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return '127.0.0.1';
}
