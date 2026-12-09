import { Prisma, type Subscription } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { effectivePlan, subscriptionGrantsAccess } from "@/lib/subscription-access";
import { EduzzService, EduzzWebhookError, type EduzzProduct } from "./eduzz.service";
import type { ParsedEduzzEvent } from "./eduzz.types";

export function subscriptionUpdate(event: ParsedEduzzEvent, product: EduzzProduct, existing: Subscription | null, now = new Date()) {
  const occurredAt = event.occurredAt!;
  if (event.kind !== "revoke" && existing?.lastProviderEventAt && occurredAt < existing.lastProviderEventAt) return null;
  if (event.kind === "revoke" && existing?.lastPaymentAt && occurredAt < existing.lastPaymentAt) return null;
  if (event.kind === "revoke" && event.paidAt && existing?.lastPaymentAt && event.paidAt < existing.lastPaymentAt) return null;
  if (existing?.accessRevokedAt && event.newStatus === "ACTIVE" && (event.kind !== "payment" || !event.paidAt || event.paidAt <= existing.accessRevokedAt)) return null;
  let periodEnd = event.currentPeriodEnd || existing?.currentPeriodEnd || null;
  let status = event.newStatus;
  if (event.kind === "payment") {
    const calculated = EduzzService.periodEnd(event.paidAt!, product.months);
    if (existing?.accessRevokedAt) periodEnd = null;
    periodEnd = periodEnd && periodEnd > calculated ? periodEnd : calculated;
  }
  if (status === "CANCELED") {
    // Only preserve a period already earned by a paid/active subscription.
    periodEnd = existing && subscriptionGrantsAccess(existing, now) ? existing.currentPeriodEnd : null;
  }
  if (status === "ACTIVE" && !periodEnd) status = "PENDING";
  return {
    plan:product.plan, status, providerProductId:product.productId,
    providerSubscriptionId:event.subscriptionId || existing?.providerSubscriptionId || null,
    currentPeriodEnd:periodEnd,
    lastProviderEventAt:existing?.lastProviderEventAt && existing.lastProviderEventAt > occurredAt ? existing.lastProviderEventAt : occurredAt,
    lastPaymentAt:event.kind === "payment" ? event.paidAt : existing?.lastPaymentAt || null,
    lastInvoiceId:event.kind === "payment" ? event.invoiceId || null : existing?.lastInvoiceId || null,
    accessRevokedAt:event.kind === "revoke" ? occurredAt : event.kind === "payment" ? null : existing?.accessRevokedAt || null,
    canceledAt:status === "CANCELED" ? occurredAt : status === "ACTIVE" ? null : existing?.canceledAt || null,
  };
}

export async function processEduzzEvent(event: ParsedEduzzEvent) {
  if (event.kind === "ping" || event.kind === "ignored") return {received:true, ignored:true, reason:event.kind};
  const product = EduzzService.resolveProduct(event.productIds);
  if (!product) return {received:true, ignored:true, reason:"unrelated_product"};
  if (!event.subscriptionId && (event.kind !== "payment" || !event.email || !event.invoiceId)) {
    throw new EduzzWebhookError("MISSING_CONTRACT", "Contrato da assinatura ausente.", 422);
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(async tx => {
        if (await tx.webhookEvent.findUnique({where:{providerEventId:event.providerEventId},select:{id:true}})) return {received:true, ignored:true, reason:"duplicate"};
        let subscription;
        if (event.subscriptionId) {
          subscription = await tx.subscription.findUnique({ where: { providerSubscriptionId: event.subscriptionId }, include: { user: true } });
        } else {
          // Eduzz can send a recurring invoice with contract=null. Link it only
          // to a unique, existing provider contract for this buyer and product.
          const matches = await tx.subscription.findMany({
            where: {
              provider: "eduzz", providerProductId: product.productId,
              providerSubscriptionId: { not: null },
              user: { email: { equals: event.email, mode: "insensitive" } },
            },
            include: { user: true },
            take: 2,
          });
          if (matches.length !== 1 || !["ACTIVE", "PENDING", "PAST_DUE"].includes(matches[0].status) || matches[0].accessRevokedAt) {
            throw new EduzzWebhookError("UNRESOLVED_INVOICE_CONTRACT", "A fatura não pôde ser associada a um contrato elegível único.", 422);
          }
          subscription = matches[0];
        }
        let user = subscription?.user || (event.email ? await tx.user.findFirst({where:{email:{equals:event.email,mode:"insensitive"}}}) : null);
        if (!user && event.email) {
          user = await tx.user.create({data:{email:event.email, name:event.userName?.slice(0,160) || event.email.split("@")[0], role:"USER",planTier:"free",status:"Ativo"}});
        }
        if (!user) throw new EduzzWebhookError("CUSTOMER_NOT_FOUND", "Cliente da assinatura não identificado.", 422);
        if (!subscription) {
          subscription = await tx.subscription.findFirst({
            where: {
              userId: user.id,
              provider: "eduzz",
              providerSubscriptionId: null,
              plan: product.plan,
              status: "PENDING",
              OR: [{ providerProductId: product.productId }, { providerProductId: null }],
            },
            // Prefer a checkout for the exact product while retaining legacy pending records.
            orderBy: [{ providerProductId: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
            include: { user: true },
          });
        }
        const update = subscriptionUpdate(event, product, subscription);
        const payloadSummary = event.subscriptionId ? event.sanitizedPayload : JSON.stringify({
          ...JSON.parse(event.sanitizedPayload), contractId: subscription?.providerSubscriptionId,
        });
        await tx.webhookEvent.create({data:{provider:"eduzz",providerEventId:event.providerEventId,eventType:event.eventType,payloadSummary}});
        if (!update) return {received:true, ignored:true, reason:"stale_event"};
        if (subscription) await tx.subscription.update({where:{id:subscription.id},data:update});
        else await tx.subscription.create({data:{userId:user.id,provider:"eduzz",...update}});
        const subscriptions = await tx.subscription.findMany({where:{userId:user.id}});
        const planTier = effectivePlan(subscriptions);
        await tx.user.update({where:{id:user.id},data:{planTier}});
        await tx.auditLog.create({data:{action:"SUBSCRIPTION_WEBHOOK_PROCESSED",actorUserId:user.id,resourceType:"subscription",resourceId:event.providerEventId,outcome:"SUCCESS",metadata:JSON.stringify({event:event.eventType,status:update.status,planTier,productId:product.productId})}});
        return {received:true,success:true};
      }, {isolationLevel:Prisma.TransactionIsolationLevel.Serializable, maxWait:5000, timeout:15000});
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? error.code : null;
      // A transaction retry rechecks event IDs and contract ownership. A unique
      // conflict is never blindly reported as a successfully processed payment.
      if ((code === "P2034" || code === "P2002") && attempt < 2) continue;
      throw error;
    }
  }
  throw new Error("Falha ao processar evento.");
}
