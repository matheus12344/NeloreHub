import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleAuthError, requireAuthContext } from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { handleCorsPreflight, withCors } from "@/lib/security/cors";
import { subscriptionGrantsAccess } from "@/lib/subscription-access";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "subscription_read", 60, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const ctx = await requireAuthContext(request);
    const { searchParams } = new URL(request.url);
    const requestedEmail = searchParams.get("email")?.trim().toLowerCase();

    if (requestedEmail && requestedEmail !== ctx.email && !ctx.isAdmin) {
      return withCors(
        request,
        NextResponse.json(
          { error: "Não é permitido consultar a assinatura de outra conta.", code: "FORBIDDEN" },
          { status: 403 }
        )
      );
    }

    const subscriptions = await prisma.subscription.findMany({
      where: { userId: ctx.userId },
      orderBy: { updatedAt: "desc" },
    });
    const latestSub = subscriptions.find(sub => sub.plan === ctx.planTier && subscriptionGrantsAccess(sub)) || subscriptions[0];

    const isPaidTier =
      ctx.planTier === "starter" ||
      ctx.planTier === "pro" ||
      ctx.planTier === "vip" ||
      ctx.planTier === "founder";

    const active = isPaidTier;
    const expired = latestSub?.currentPeriodEnd && latestSub.currentPeriodEnd <= new Date() && ["ACTIVE","CANCELED"].includes(latestSub.status);

    return withCors(
      request,
      NextResponse.json({
        status: active ? "ACTIVE" : expired ? "EXPIRED" : latestSub?.status || "NONE",
        plan: active ? ctx.planTier : "free",
        active,
        hasAppAccess: ctx.hasAppAccess,
        nextBillingAt: latestSub?.currentPeriodEnd
          ? latestSub.currentPeriodEnd.toISOString()
          : null,
        subscription: latestSub
          ? {
              id: latestSub.id,
              plan: latestSub.plan,
              status: latestSub.status,
              currentPeriodEnd: latestSub.currentPeriodEnd?.toISOString() || null,
              canceledAt: latestSub.canceledAt?.toISOString() || null,
            }
          : null,
      }, { headers: { "Cache-Control": "private, no-store" } })
    );
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withCors(request, authRes);
    console.error("API Error GET /api/subscription:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao buscar assinatura." },
        { status: 500 }
      )
    );
  }
}
