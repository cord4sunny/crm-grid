import redis from './redis.js';

export async function cacheGet(key) {
  try {
    const data = await redis.get(key);
    if (!data) return null;
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  } catch {
    return null;
  }
}

export async function cacheSet(key, ttl, data) {
  try {
    const serialized = typeof data === 'string' ? data : JSON.stringify(data);
    await redis.setex(key, ttl, serialized);
  } catch {
    // cache unavailable — continue without caching
  }
}

export async function cacheInvalidate(pattern) {
  try {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== '0');
  } catch {
    // cache unavailable — continue
  }
}
