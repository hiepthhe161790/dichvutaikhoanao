import { redis, isRedisEnabled } from './redis';

// L1 Cache: Bounded in-memory cache (0ms latency, prevents unbounded heap growth)
const MAX_L1_ENTRIES = 500;
const l1Cache = new Map<string, { value: any; expiry: number }>();

function setBoundedL1(key: string, value: any, ttlMs: number): void {
  const now = Date.now();
  if (l1Cache.size >= MAX_L1_ENTRIES && !l1Cache.has(key)) {
    for (const [k, entry] of l1Cache.entries()) {
      if (now >= entry.expiry) {
        l1Cache.delete(k);
      }
    }
    if (l1Cache.size >= MAX_L1_ENTRIES) {
      const oldestKey = l1Cache.keys().next().value;
      if (oldestKey !== undefined) {
        l1Cache.delete(oldestKey);
      }
    }
  }
  l1Cache.set(key, { value, expiry: now + ttlMs });
}

export async function getCache<T>(key: string): Promise<T | null> {
  // 1. Check L1 Cache first
  const l1Cached = l1Cache.get(key);
  if (l1Cached) {
    if (Date.now() < l1Cached.expiry) {
      return l1Cached.value as T;
    }
    l1Cache.delete(key);
  }

  // 2. Check L2 Cache (Redis)
  if (isRedisEnabled && redis) {
    try {
      const cached = await redis.get(key);
      if (cached !== null && cached !== undefined) {
        const parsed = typeof cached === 'string' ? JSON.parse(cached) : (cached as T);
        setBoundedL1(key, parsed, 10 * 1000);
        return parsed;
      }
    } catch (e) {
      console.error('[Cache L2] Error getting from Redis:', e);
    }
  }

  return null;
}

export async function setCache(key: string, value: any, ttlSeconds: number = 30): Promise<void> {
  setBoundedL1(key, value, ttlSeconds * 1000);

  if (isRedisEnabled && redis) {
    try {
      await redis.set(key, JSON.stringify(value), { ex: ttlSeconds });
    } catch (e) {
      console.error('[Cache L2] Error setting in Redis:', e);
    }
  }
}

export async function invalidateCache(key: string): Promise<void> {
  l1Cache.delete(key);

  if (isRedisEnabled && redis) {
    try {
      await redis.del(key);
    } catch (e) {
      console.error('[Cache L2] Error deleting from Redis:', e);
    }
  }
}

export async function invalidateCacheByPrefix(prefix: string): Promise<void> {
  const matchedKeys: string[] = [];
  for (const key of l1Cache.keys()) {
    if (key.startsWith(prefix)) {
      matchedKeys.push(key);
      l1Cache.delete(key);
    }
  }

  if (isRedisEnabled && redis && matchedKeys.length > 0) {
    try {
      await redis.del(...matchedKeys);
    } catch (e) {
      console.error('[Cache L2] Error deleting prefix keys from Redis:', e);
    }
  }
}
