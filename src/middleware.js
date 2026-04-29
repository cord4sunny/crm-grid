import { NextResponse } from 'next/server';

// In-memory sliding window rate limiter (Edge-compatible, per-instance)
const windows = new Map();

const RATE_LIMITS = {
  auth: { window: 60, max: 30, keyPrefix: 'rl:auth' },
  bulkImport: { window: 3600, max: 5, keyPrefix: 'rl:bulk' },
  emailSync: { window: 300, max: 1, keyPrefix: 'rl:esync' },
  general: { window: 60, max: 600, keyPrefix: 'rl:gen' },
};

// Cleanup old entries every 60s
let lastCleanup = Date.now();
function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < 60000) return;
  lastCleanup = now;
  for (const [key, timestamps] of windows) {
    const cutoff = now - 3600000; // keep max 1hr
    const filtered = timestamps.filter(t => t > cutoff);
    if (filtered.length === 0) windows.delete(key);
    else windows.set(key, filtered);
  }
}

function checkRateLimit(key, config) {
  cleanup();
  const now = Date.now();
  const windowStart = now - config.window * 1000;

  let timestamps = windows.get(key) || [];
  timestamps = timestamps.filter(t => t > windowStart);
  timestamps.push(now);
  windows.set(key, timestamps);

  const count = timestamps.length;
  return {
    allowed: count <= config.max,
    remaining: Math.max(0, config.max - count),
    resetAt: Math.ceil(now / 1000) + config.window,
  };
}

function getClientIp(req) {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || req.headers.get('x-real-ip')
    || 'unknown';
}

function getUserFromToken(req) {
  const auth = req.headers.get('authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;

  const token = auth.split(' ')[1];
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.sub;
  } catch {
    return null;
  }
}

export async function middleware(req) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  // Skip rate limiting for job status polling (lightweight read-only)
  if (pathname.includes('/jobs/') && req.method === 'GET') {
    return NextResponse.next();
  }

  // Twilio webhooks (signature-validated inside the handler, not JWT-bearer)
  if (pathname.startsWith('/api/twilio/')) {
    return NextResponse.next();
  }

  let config;
  let rateLimitKey;

  if (pathname.startsWith('/api/auth/')) {
    config = RATE_LIMITS.auth;
    rateLimitKey = `${config.keyPrefix}:${getClientIp(req)}`;
  } else if (pathname.endsWith('/leads/bulk') && req.method === 'POST') {
    config = RATE_LIMITS.bulkImport;
    const userId = getUserFromToken(req);
    if (!userId) return NextResponse.next();
    rateLimitKey = `${config.keyPrefix}:${userId}`;
  } else if (pathname.includes('/emails/sync') && req.method === 'POST') {
    config = RATE_LIMITS.emailSync;
    const userId = getUserFromToken(req);
    if (!userId) return NextResponse.next();
    rateLimitKey = `${config.keyPrefix}:${userId}`;
  } else {
    config = RATE_LIMITS.general;
    const userId = getUserFromToken(req);
    rateLimitKey = userId
      ? `${config.keyPrefix}:${userId}`
      : `${config.keyPrefix}:${getClientIp(req)}`;
  }

  const result = checkRateLimit(rateLimitKey, config);

  if (!result.allowed) {
    return NextResponse.json(
      {
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        details: { retryAfter: result.resetAt },
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(config.window),
          'X-RateLimit-Limit': String(config.max),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(result.resetAt),
        },
      }
    );
  }

  const response = NextResponse.next();
  response.headers.set('X-RateLimit-Limit', String(config.max));
  response.headers.set('X-RateLimit-Remaining', String(result.remaining));
  response.headers.set('X-RateLimit-Reset', String(result.resetAt));

  return response;
}

export const config = {
  matcher: '/api/:path*',
};
