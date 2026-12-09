import { cookies } from "next/headers";
import { cache } from "react";
import { NextResponse } from "next/server";
import { createClient as createSupabaseJsClient, type User as SupabaseAuthUser } from "@supabase/supabase-js";
import { createClient as createServerCookieClient } from "@/utils/supabase/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/security/audit";
import { confirmedAppSubscription, effectivePlan } from "@/lib/subscription-access";

export class HttpAuthError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface AuthenticatedContext {
  authUserId: string;
  email: string;
  userId: string;
  role: string;
  planTier: "free" | "starter" | "pro" | "vip" | "founder";
  isAdmin: boolean;
  canViewPremium: boolean;
  hasAppAccess: boolean;
}

function parseEnvList(raw: string | undefined): string[] {
  return (raw || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isConfiguredAdminIdentity(params: {
  authUserId: string;
  email?: string | null;
  appMetadata?: Record<string, unknown>;
  dbRole?: string | null;
  dbStatus?: string | null;
}): boolean {
  if (params.dbStatus && params.dbStatus !== "Ativo") {
    return false;
  }

  if (params.appMetadata?.role === "admin") {
    return true;
  }

  if (params.dbRole && params.dbRole.toUpperCase() === "ADMIN") {
    return true;
  }

  const allowedIds = [
    ...parseEnvList(process.env.ADMIN_USER_IDS),
    ...parseEnvList(process.env.ABCZ_ADMIN_USER_IDS),
  ];
  if (allowedIds.includes(params.authUserId)) {
    return true;
  }

  const allowedEmails = parseEnvList(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase());
  if (params.email && allowedEmails.includes(params.email.trim().toLowerCase())) {
    return true;
  }

  return false;
}

function normalizePlanTier(tier: string | null | undefined): "free" | "starter" | "pro" | "vip" | "founder" {
  const lower = (tier || "free").trim().toLowerCase();
  if (lower === "vip" || lower === "pro" || lower === "starter" || lower === "founder") {
    return lower;
  }
  return "free";
}

async function resolveSupabaseAuthUser(request?: Request): Promise<SupabaseAuthUser | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new HttpAuthError(
      "AUTH_UNAVAILABLE",
      "Serviço de autenticação não configurado no servidor.",
      503
    );
  }

  const authHeader = request?.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const directClient = createSupabaseJsClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await directClient.auth.getUser(token);
    if (error || !data.user) return null;
    return data.user;
  }

  try {
    const cookieStore = await cookies();
    const ssrClient = createServerCookieClient(cookieStore);
    const { data, error } = await ssrClient.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

export const getOptionalAuthContext = cache(async (request?: Request): Promise<AuthenticatedContext | null> => {
  const authUser = await resolveSupabaseAuthUser(request);
  if (!authUser || !authUser.email) {
    return null;
  }

  const email = authUser.email.trim().toLowerCase();

  let dbUser = await prisma.user.findFirst({
    where: {
      OR: [{ authUserId: authUser.id }, { email }],
    },
  });

  if (!dbUser) {
    const metaName =
      typeof authUser.user_metadata?.name === "string" && authUser.user_metadata.name.trim()
        ? authUser.user_metadata.name.trim()
        : email.split("@")[0];

    dbUser = await prisma.user.create({
      data: {
        authUserId: authUser.id,
        email,
        name: metaName,
        farmName:
          typeof authUser.user_metadata?.farmName === "string"
            ? authUser.user_metadata.farmName.trim() || null
            : null,
        whatsapp:
          typeof authUser.user_metadata?.whatsapp === "string"
            ? authUser.user_metadata.whatsapp.trim() || null
            : null,
        role: authUser.app_metadata?.role === "admin" ? "ADMIN" : "USER",
        planTier: "free",
        status: "Ativo",
      },
    });
  } else if (!dbUser.authUserId) {
    dbUser = await prisma.user.update({
      where: { id: dbUser.id },
      data: { authUserId: authUser.id },
    });
  }

  if (dbUser.status !== "Ativo") {
    return null;
  }

  const subscriptions = await prisma.subscription.findMany({where:{userId:dbUser.id}});
  const planTier = normalizePlanTier(effectivePlan(subscriptions, dbUser.planTier));
  const isAdmin = isConfiguredAdminIdentity({
    authUserId: authUser.id,
    email,
    appMetadata: authUser.app_metadata,
    dbRole: dbUser.role,
    dbStatus: dbUser.status,
  });

  return {
    authUserId: authUser.id,
    email,
    userId: dbUser.id,
    role: isAdmin ? "ADMIN" : dbUser.role,
    planTier,
    isAdmin,
    hasAppAccess: isAdmin || subscriptions.some(sub => confirmedAppSubscription(sub)),
    canViewPremium: isAdmin || planTier === "pro" || planTier === "vip" || planTier === "founder",
  };
});

export async function requireAuthContext(request?: Request): Promise<AuthenticatedContext> {
  const ctx = await getOptionalAuthContext(request);
  if (!ctx) {
    throw new HttpAuthError("UNAUTHENTICATED", "Autenticação necessária.", 401);
  }
  return ctx;
}

export async function requireAdminContext(request?: Request, resource = "admin_api"): Promise<AuthenticatedContext> {
  const ctx = await getOptionalAuthContext(request);
  if (!ctx) {
    throw new HttpAuthError("UNAUTHENTICATED", "Sessão administrativa obrigatória.", 401);
  }
  if (!ctx.isAdmin) {
    await recordAuditLog({
      actorUserId: ctx.userId,
      actorAuthId: ctx.authUserId,
      action: "ADMIN_ACCESS_DENIED",
      resourceType: resource,
      outcome: "DENIED",
      request,
    });
    throw new HttpAuthError("FORBIDDEN", "Acesso restrito a administradores autorizados.", 403);
  }
  return ctx;
}

export async function requireAppAccess(request: Request): Promise<AuthenticatedContext> {
  const ctx = await requireAuthContext(request);
  if (!ctx.hasAppAccess) {
    throw new HttpAuthError("SUBSCRIPTION_REQUIRED", "Uma assinatura com pagamento confirmado é necessária.", 403);
  }
  return ctx;
}

export function handleAuthError(error: unknown): NextResponse | null {
  if (error instanceof HttpAuthError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }
  return null;
}

