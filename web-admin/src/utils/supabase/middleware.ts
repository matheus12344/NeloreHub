import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

function isPublicReadCatalogRoute(pathname: string, method: string): boolean {
  if (method !== "GET") return false;
  if (pathname === "/api/animais") return true;
  if (
    pathname.startsWith("/api/animais/") &&
    pathname !== "/api/animais/check-rgd" &&
    pathname !== "/api/animais/search-ancestor"
  ) {
    return true;
  }
  if (pathname === "/api/breeders" || pathname.startsWith("/api/breeders/")) return true;
  if (pathname === "/api/auctions" || pathname.startsWith("/api/auctions/")) return true;
  return false;
}

function isSelfHandledApiRoute(pathname: string, method: string): boolean {
  if (method === "OPTIONS") return true;
  if (pathname === "/api/webhooks/eduzz" && method === "POST") return true;
  if (pathname === "/api/subscription" || pathname === "/api/subscription/checkout") return true;
  if (pathname === "/api/favorites") return true;
  if (isPublicReadCatalogRoute(pathname, method)) return true;
  return false;
}

export const updateSession = async (request: NextRequest) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const pathname = request.nextUrl.pathname;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  const isApi = pathname.startsWith("/api/");
  const selfHandled = isApi && isSelfHandledApiRoute(pathname, request.method);

  if (!supabaseUrl || !supabaseKey) {
    if (isApi && !selfHandled) {
      return NextResponse.json(
        { error: "Serviço de autenticação não configurado.", code: "AUTH_UNAVAILABLE" },
        { status: 503 }
      );
    }
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // These handlers verify requests themselves. A cookie lookup here would
  // duplicate authentication or validate a session the handler will not use.
  const hasBearer = (request.headers.get("authorization") || "").toLowerCase().startsWith("bearer ");
  if (selfHandled || (isApi && hasBearer)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isApi) {
    if (!user) {
      return NextResponse.json(
        { error: "Sessão administrativa obrigatória.", code: "UNAUTHENTICATED" },
        { status: 401 }
      );
    }

    return supabaseResponse;
  }

  if (pathname.startsWith("/login")) {
    return supabaseResponse;
  }

  if (!user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
};

export const createClient = updateSession;
