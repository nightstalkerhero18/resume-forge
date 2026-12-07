import "server-only";
import { NextResponse } from "next/server";

/**
 * Small in-memory rate limiter for the expensive endpoints (Chromium renders, Groq calls, file parsing).
 * Fixed one-minute windows, counted per client IP and also across all clients: the IP comes from
 * proxy headers, which a client can fake when the app is exposed directly, so the global cap still holds.
 * State lives in this server process (per warm instance on serverless): best effort, no shared store.
 */

type Limit = { perIp: number; total: number };

export const LIMITS = {
  pdf: { perIp: 10, total: 30 },
  docx: { perIp: 20, total: 60 },
  import: { perIp: 6, total: 20 },
  tailor: { perIp: 6, total: 20 },
} satisfies Record<string, Limit>;

const WINDOW_MS = 60_000;
const windows = new Map<string, { count: number; reset: number }>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "local";
}

/** Counts one request against `key`; returns the seconds to wait if the limit is exceeded. */
function hit(key: string, max: number, now: number): number | null {
  let w = windows.get(key);
  if (!w || now >= w.reset) {
    w = { count: 0, reset: now + WINDOW_MS };
    windows.set(key, w);
  }
  if (w.count >= max) return Math.ceil((w.reset - now) / 1000);
  w.count++;
  return null;
}

/** null when the request may proceed, otherwise a 429 response with Retry-After. */
export function rateLimit(req: Request, name: keyof typeof LIMITS): NextResponse | null {
  const now = Date.now();
  if (windows.size > 10_000) {
    for (const [k, w] of windows) if (now >= w.reset) windows.delete(k);
  }
  const limit: Limit = LIMITS[name];
  // Per-IP first, so a client over its own limit doesn't use up everyone's budget.
  const wait = hit(`${name}|${clientIp(req)}`, limit.perIp, now) ?? hit(`${name}|*`, limit.total, now);
  if (wait === null) return null;
  return NextResponse.json(
    { error: `Too many requests — please wait ${wait}s and try again.`, retryAfter: wait },
    { status: 429, headers: { "Retry-After": String(wait) } },
  );
}
