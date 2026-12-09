import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { EduzzService, EduzzWebhookError } from "@/services/eduzz/eduzz.service";
import { handleAuthError, requireAuthContext } from "@/lib/auth/server-auth";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 16 * 1024);
  if (tooLarge) return withCors(request, tooLarge);

  const rateLimited = checkRateLimit(request, "subscription_checkout", 15, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const ctx = await requireAuthContext(request);

    let body;
    try {
      body = await request.json();
    } catch {
      return withCors(
        request,
        NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 })
      );
    }

    const requestedEmail =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : undefined;
    if (requestedEmail && requestedEmail !== ctx.email) {
      return withCors(
        request,
        NextResponse.json(
          { error: "O checkout deve corresponder à conta autenticada.", code: "FORBIDDEN" },
          { status: 403 }
        )
      );
    }

    const rawPlan = typeof body?.planId === "string" ? body.planId.trim().toLowerCase() : "";
    if (!EduzzService.isValidPaidPlan(rawPlan)) {
      return withCors(
        request,
        NextResponse.json(
          { error: "Plano inválido. Escolha entre Starter, PRO, VIP ou Sócio-Fundador.", code: "INVALID_PLAN" },
          { status: 400 }
        )
      );
    }

    const billingPeriod = body?.billingPeriod === undefined ? "monthly" : body.billingPeriod;
    if ((billingPeriod !== "monthly" && billingPeriod !== "annual") || (billingPeriod === "annual" && rawPlan !== "founder")) {
      return withCors(
        request,
        NextResponse.json({ error: "Período de cobrança inválido para este plano.", code: "INVALID_BILLING_PERIOD" }, { status: 400 })
      );
    }

    const { checkoutUrl, productId } = EduzzService.getCheckout(ctx.email, rawPlan, billingPeriod);

    const pending = await prisma.subscription.findFirst({
      where: { userId: ctx.userId, provider: "eduzz", plan: rawPlan, status: "PENDING", providerSubscriptionId: null, providerProductId: productId },
      select: { id: true },
    });
    if (!pending) await prisma.subscription.create({
      data: {
        userId: ctx.userId,
        provider: "eduzz",
        plan: rawPlan,
        providerProductId: productId,
        status: "PENDING",
      },
    });

    await recordAuditLog({
      actorUserId: ctx.userId,
      actorAuthId: ctx.authUserId,
      action: "SUBSCRIPTION_CHECKOUT_CREATED",
      resourceType: "subscription",
      metadata: { plan: rawPlan, billingPeriod },
      request,
    });

    return withCors(request, NextResponse.json({ checkoutUrl }));
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withCors(request, authRes);

    if (error instanceof EduzzWebhookError) {
      return withCors(
        request,
        NextResponse.json(
          { error: error.message, code: error.code },
          { status: error.status }
        )
      );
    }

    console.error("API Error POST /api/subscription/checkout:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao gerar checkout." },
        { status: 500 }
      )
    );
  }
}
