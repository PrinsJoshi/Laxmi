import "server-only";

/**
 * Fixed-window rate limiter.
 *  - With UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN set it is shared across all
 *    serverless instances (recommended in production).
 *  - Otherwise it falls back to per-instance memory: good enough for a single small salon
 *    and for local development, but a determined attacker could spread across instances.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

declare global {
  var __laxmiRate: Map<string, Bucket> | undefined;
}
const memory = (globalThis.__laxmiRate ??= new Map<string, Bucket>());

export interface RateResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export async function rateLimit(key: string, limit: number, windowSec: number): Promise<RateResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const redisKey = `laxmi:rl:${key}:${Math.floor(Date.now() / (windowSec * 1000))}`;
      const res = await fetch(`${url}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["EXPIRE", redisKey, String(windowSec + 5)],
        ]),
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const [incr] = (await res.json()) as { result: number }[];
        const count = Number(incr?.result ?? 0);
        return { ok: count <= limit, remaining: Math.max(0, limit - count), retryAfterSec: windowSec };
      }
    } catch {
      /* Redis unreachable: fall back to memory rather than blocking customers */
    }
  }
  const now = Date.now();
  if (memory.size > 5000) {
    for (const [k, b] of memory) if (b.resetAt < now) memory.delete(k);
  }
  const bucket = memory.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { ok: true, remaining: limit - 1, retryAfterSec: windowSec };
  }
  bucket.count += 1;
  return {
    ok: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",")[0] : headers.get("x-real-ip")) ?? "unknown";
  return ip.trim().slice(0, 64) || "unknown";
}

/** test hook */
export function resetRateLimits() {
  memory.clear();
}
