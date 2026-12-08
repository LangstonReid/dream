import { type NextRequest, NextResponse } from "next/server";

import { matchRequests } from "@/lib/copy/matches";

/**
 * Sliding-window rate limiter.
 *
 * Uses Upstash Redis when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * are set (production). Falls back to a per-instance in-memory window
 * otherwise (local dev, preview). The fallback is best effort: serverless
 * instances do not share memory, so it slows an attacker rather than
 * stopping one. Production must configure Upstash; the health check reports
 * which mode is active.
 */

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Window {
  count: number;
  resetAt: number;
}

const memory = new Map<string, Window>();

function memoryLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): RateLimitResult {
  const now = Date.now();
  const current = memory.get(key);
  if (!current || current.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    if (memory.size > 10_000) {
      for (const [k, w] of memory) if (w.resetAt <= now) memory.delete(k);
    }
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  current.count += 1;
  const ok = current.count <= limit;
  return {
    ok,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: ok ? 0 : Math.ceil((current.resetAt - now) / 1000),
  };
}

async function upstashLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    // INCR then EXPIRE on first hit, pipelined. Fixed window, good enough here.
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, windowSeconds, "NX"],
        ["TTL", key],
      ]),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ result: number }>;
    const count = Number(rows[0]?.result ?? 0);
    const ttl = Number(rows[2]?.result ?? windowSeconds);
    const ok = count <= limit;
    return {
      ok,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: ok ? 0 : Math.max(1, ttl),
    };
  } catch {
    return null;
  }
}

export function rateLimitMode(): "upstash" | "memory" {
  return process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
    ? "upstash"
    : "memory";
}

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  return (
    (await upstashLimit(`rl:${key}`, limit, windowSeconds)) ??
    memoryLimit(key, limit, windowSeconds)
  );
}

export function clientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  return (
    (fwd ? fwd.split(",")[0] : request.headers.get("x-real-ip")) ?? "unknown"
  );
}

/**
 * Limit by IP and, when given, by a second key (an email, an event) so one
 * address cannot be hammered from many IPs either. Returns null when allowed,
 * or the seconds to wait when not.
 */
export async function limitRequest(
  request: NextRequest,
  scope: string,
  opts: { perIp: [number, number]; perKey?: [string, number, number] },
): Promise<number | null> {
  const ip = await rateLimit(
    `${scope}:ip:${clientIp(request)}`,
    opts.perIp[0],
    opts.perIp[1],
  );
  if (!ip.ok) return ip.retryAfterSeconds;
  if (opts.perKey) {
    const [key, limit, windowSeconds] = opts.perKey;
    const k = await rateLimit(
      `${scope}:key:${key.toLowerCase()}`,
      limit,
      windowSeconds,
    );
    if (!k.ok) return k.retryAfterSeconds;
  }
  return null;
}

export function limitAttendeeAi(
  request: NextRequest,
  scope: string,
  attendeeId: string,
): Promise<number | null> {
  return limitRequest(request, scope, {
    perIp: [60, 60 * 60],
    perKey: [attendeeId, 30, 60 * 60],
  });
}

export function tooManyRequests(wait: number) {
  return NextResponse.json(
    { data: null, success: false, message: matchRequests.rateLimited },
    { status: 429, headers: { "Retry-After": String(wait) } },
  );
}
