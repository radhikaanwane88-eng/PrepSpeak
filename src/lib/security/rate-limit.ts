import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

export type RateLimitBucket = "auth" | "llm" | "token" | "proctoring" | "default";

const LIMITS: Record<RateLimitBucket, { max: number; windowSec: number }> = {
  auth: { max: 15, windowSec: 60 },
  llm: { max: 30, windowSec: 60 },
  token: { max: 20, windowSec: 60 },
  proctoring: { max: 120, windowSec: 60 },
  default: { max: 90, windowSec: 60 },
};

const redisLimiters = new Map<RateLimitBucket, Ratelimit>();
const memoryBuckets = new Map<string, number[]>();

function getUpstashLimiter(bucket: RateLimitBucket): Ratelimit | null {
  if (!env.redis.configured) return null;
  const cached = redisLimiters.get(bucket);
  if (cached) return cached;
  try {
    const redis = new Redis({
      url: env.redis.url,
      token: env.redis.token,
    });
    const cfg = LIMITS[bucket];
    const limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(cfg.max, `${cfg.windowSec} s`),
      prefix: `hiresense:rl:${bucket}`,
    });
    redisLimiters.set(bucket, limiter);
    return limiter;
  } catch {
    return null;
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  source: "upstash" | "memory";
}

export async function checkRateLimit(
  bucket: RateLimitBucket,
  identifier: string
): Promise<RateLimitResult> {
  const cfg = LIMITS[bucket];
  const limiter = getUpstashLimiter(bucket);
  if (limiter) {
    try {
      const res = await limiter.limit(identifier);
      return {
        allowed: res.success,
        remaining: res.remaining,
        resetAt: res.reset,
        source: "upstash",
      };
    } catch {
      // Fallback to memory limiter if Redis is temporarily unreachable
    }
  }

  const key = `${bucket}:${identifier}`;
  const now = Date.now();
  const windowMs = cfg.windowSec * 1000;
  const timestamps = (memoryBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= cfg.max) {
    memoryBuckets.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      resetAt: timestamps[0] + windowMs,
      source: "memory",
    };
  }
  timestamps.push(now);
  memoryBuckets.set(key, timestamps);
  return {
    allowed: true,
    remaining: Math.max(0, cfg.max - timestamps.length),
    resetAt: now + windowMs,
    source: "memory",
  };
}

export function resetMemoryRateLimits(): void {
  memoryBuckets.clear();
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}
