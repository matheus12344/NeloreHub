import { NextResponse } from "next/server";

interface RateWindow {
  start: number;
  count: number;
}

const rateWindows = new Map<string, RateWindow>();
const MAX_TRACKED_KEYS = 5000;

export function getClientIdentifier(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

export function checkRateLimit(
  request: Request,
  scope: string,
  maxRequests: number,
  windowMs = 60_000,
  subjectId?: string
): NextResponse | null {
  const now = Date.now();

  if (rateWindows.size > MAX_TRACKED_KEYS) {
    for (const [key, win] of rateWindows) {
      if (now - win.start >= windowMs) {
        rateWindows.delete(key);
      }
    }
  }

  const subject = subjectId || getClientIdentifier(request);
  const key = `${scope}:${subject}`;
  const existing = rateWindows.get(key);

  if (!existing || now - existing.start >= windowMs) {
    rateWindows.set(key, { start: now, count: 1 });
    return null;
  }

  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - existing.start)) / 1000));
    return NextResponse.json(
      { error: "Muitas requisições. Aguarde antes de tentar novamente." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  existing.count += 1;
  return null;
}

export function parsePagination(
  searchParams: URLSearchParams,
  defaultLimit = 1000,
  maxLimit = 5000
): { take: number; skip: number } {
  const rawLimit = Number(searchParams.get("limit") ?? defaultLimit);
  const rawOffset = Number(searchParams.get("offset") ?? 0);

  const take = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), maxLimit)
    : defaultLimit;
  const skip = Number.isFinite(rawOffset) ? Math.max(Math.trunc(rawOffset), 0) : 0;

  return { take, skip };
}

export function checkMaxContentLength(request: Request, maxBytes: number): NextResponse | null {
  const rawLength = request.headers.get("content-length");
  if (!rawLength) return null;
  const parsed = Number(rawLength);
  if (Number.isFinite(parsed) && parsed > maxBytes) {
    return NextResponse.json(
      { error: "Tamanho da requisição excede o limite permitido." },
      { status: 413 }
    );
  }
  return null;
}

