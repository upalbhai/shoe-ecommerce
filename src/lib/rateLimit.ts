export interface RateLimitOptions {
  keyPrefix: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  headers: Record<string, string>;
}

const buckets = new Map<string, number[]>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip')?.trim() || 'local';
}

/**
 * Sliding-window in-memory rate limiter keyed by route prefix + client IP.
 */
export function checkRateLimit(request: Request, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const windowStart = now - opts.windowMs;
  const bucketKey = `${opts.keyPrefix}:${getClientIp(request)}`;

  const timestamps = (buckets.get(bucketKey) ?? []).filter((ts) => ts > windowStart);

  if (timestamps.length >= opts.limit) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
    buckets.set(bucketKey, timestamps);
    return {
      ok: false,
      limit: opts.limit,
      remaining: 0,
      retryAfterSeconds,
      headers: {
        'X-RateLimit-Limit': String(opts.limit),
        'X-RateLimit-Remaining': '0',
        'Retry-After': String(retryAfterSeconds),
      },
    };
  }

  timestamps.push(now);
  buckets.set(bucketKey, timestamps);

  // Periodic cleanup if bucket map grows large
  if (buckets.size > 5000) {
    for (const [k, list] of buckets.entries()) {
      if (list.every((ts) => ts <= windowStart)) buckets.delete(k);
    }
  }

  const remaining = Math.max(0, opts.limit - timestamps.length);
  return {
    ok: true,
    limit: opts.limit,
    remaining,
    retryAfterSeconds: 0,
    headers: {
      'X-RateLimit-Limit': String(opts.limit),
      'X-RateLimit-Remaining': String(remaining),
    },
  };
}

export function rateLimitResponse(result: RateLimitResult): Response {
  return new Response(
    JSON.stringify({
      error: `Too many requests. Try again in ${result.retryAfterSeconds}s.`,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        ...result.headers,
      },
    },
  );
}
