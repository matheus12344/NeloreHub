import { cookies } from "next/headers";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { ABCZError } from "./abcz.service";

function parseCsvEnv(raw: string | undefined): string[] {
  return (raw || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isABCZAdmin(user: {
  id: string;
  email?: string | null;
  app_metadata?: Record<string, unknown>;
} | null | undefined): boolean {
  if (!user || !user.id) return false;
  const allowedIds = [
    ...parseCsvEnv(process.env.ABCZ_ADMIN_USER_IDS),
    ...parseCsvEnv(process.env.ADMIN_USER_IDS),
  ];
  const allowedEmails = parseCsvEnv(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase());

  // app_metadata is managed by the server; user_metadata is deliberately ignored.
  if (user.app_metadata?.role === "admin") return true;
  if (allowedIds.includes(user.id)) return true;
  if (user.email && allowedEmails.includes(user.email.trim().toLowerCase())) return true;
  return false;
}

export async function requireABCZAdmin(request?: Request): Promise<string> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new ABCZError(
      "AUTH_UNAVAILABLE",
      "Autenticação da integração indisponível. Configure o Supabase no servidor.",
      503
    );
  }

  let user: { id: string; email?: string | null; app_metadata?: Record<string, unknown> } | null = null;

  const authHeader = request?.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const directClient = createSupabaseJsClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await directClient.auth.getUser(token);
      if (!error && data.user) {
        user = data.user;
      }
    }
  } else {
    const supabase = createClient(await cookies());
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      user = data.user;
    }
  }

  if (!user) {
    throw new ABCZError(
      "UNAUTHENTICATED",
      "Entre com uma sessão administrativa Supabase para realizar esta operação.",
      401
    );
  }

  if (isABCZAdmin(user)) {
    return user.id;
  }

  if (process.env.NODE_ENV !== "test") {
    try {
      const { prisma } = await import("@/lib/prisma");
      const dbUser = await prisma.user.findFirst({
        where: {
          OR: [
            { authUserId: user.id },
            ...(user.email ? [{ email: user.email.trim().toLowerCase() }] : []),
          ],
        },
        select: { role: true, status: true },
      });
      if (dbUser?.status === "Ativo" && dbUser.role?.toUpperCase() === "ADMIN") {
        return user.id;
      }
    } catch {
      // Fall through to 403 FORBIDDEN on DB lookup error
    }
  }

  throw new ABCZError(
    "FORBIDDEN",
    "Esta operação está disponível apenas para administradores autorizados.",
    403
  );
}

const windows = new Map<string, { start: number; count: number }>();
export function limitABCZRequests(scope: string, now = Date.now()): void {
  const limit = Number(process.env.ABCZ_RATE_LIMIT_PER_MINUTE || 10);
  if (!Number.isInteger(limit) || limit < 1 || limit > 60) {
    throw new ABCZError("NOT_CONFIGURED", "ABCZ_RATE_LIMIT_PER_MINUTE deve estar entre 1 e 60.", 503);
  }
  for (const [key, value] of windows) if (now - value.start >= 60000) windows.delete(key);
  const window = windows.get(scope) || { start: now, count: 0 };
  if (window.count >= limit) {
    throw new ABCZError("RATE_LIMIT", "Aguarde um minuto antes de consultar a ABCZ novamente.", 429);
  }
  window.count++;
  windows.set(scope, window);
}
