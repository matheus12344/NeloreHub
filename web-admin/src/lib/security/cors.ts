import { NextResponse } from "next/server";

function getAllowedOrigins(): Set<string> {
  const configured = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  if (process.env.NEXT_PUBLIC_APP_URL) {
    configured.push(process.env.NEXT_PUBLIC_APP_URL.trim().replace(/\/+$/, ""));
  }

  configured.push("https://nelorehubapp.vercel.app");

  if (process.env.NODE_ENV !== "production") {
    configured.push(
      "http://localhost:3000",
      "http://localhost:8081",
      "http://localhost:19006",
      "http://127.0.0.1:3000",
      "http://127.0.0.1:8081"
    );
  }

  return new Set(configured);
}

export function resolveAllowedOrigin(request: Request): string | null {
  const origin = request.headers.get("origin")?.trim().replace(/\/+$/, "");
  if (!origin) return null;

  const allowed = getAllowedOrigins();
  if (allowed.has(origin)) {
    return origin;
  }

  return null;
}

export function withCors(request: Request, response: NextResponse): NextResponse {
  const allowedOrigin = resolveAllowedOrigin(request);
  if (allowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    response.headers.set("Vary", "Origin");
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    response.headers.set("Access-Control-Max-Age", "86400");
  }
  return response;
}

export function handleCorsPreflight(request: Request): NextResponse {
  const response = new NextResponse(null, { status: 204 });
  return withCors(request, response);
}

export function withPrivateCors(request: Request, response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  return withCors(request, response);
}

