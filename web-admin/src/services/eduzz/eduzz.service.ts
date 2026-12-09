import crypto from "node:crypto";
import type { BillingPeriod, EduzzWebhookPayload, PaidPlanTier, ParsedEduzzEvent } from "./eduzz.types";
import { mapEduzzStatusToLocal } from "./eduzz.mapper";
import { brlCents } from "@/lib/eduzz-revenue";

export class EduzzWebhookError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

const PLANS = ["starter", "pro", "vip", "founder"] as const;
const EVENTS = new Set(["myeduzz.contract_created", "myeduzz.contract_updated", "myeduzz.invoice_paid", "myeduzz.invoice_refunded", "myeduzz.invoice_chargeback"]);
type Data = Record<string, unknown>;
const obj = (v: unknown): Data => v && typeof v === "object" && !Array.isArray(v) ? v as Data : {};
const text = (v: unknown): string | undefined => (typeof v === "string" || typeof v === "number") && String(v).trim() ? String(v).trim() : undefined;
const date = (v: unknown): Date | null => { const value = typeof v === "string" ? new Date(v) : null; return value && Number.isFinite(value.getTime()) ? value : null; };

export interface EduzzProduct { productId: string; plan: PaidPlanTier; months: number }

export class EduzzService {
  static isValidPaidPlan(plan: unknown): plan is PaidPlanTier {
    return typeof plan === "string" && PLANS.includes(plan.trim().toLowerCase() as PaidPlanTier);
  }

  static products(): EduzzProduct[] {
    return PLANS.flatMap(plan => {
      const id = process.env[`EDUZZ_PRODUCT_ID_${plan.toUpperCase()}`]?.trim();
      const annual = process.env[`EDUZZ_PRODUCT_ID_${plan.toUpperCase()}_ANNUAL`]?.trim();
      return [id ? {productId:id, plan, months:1} : null, annual ? {productId:annual, plan, months:12} : null].filter((p): p is EduzzProduct => p !== null);
    });
  }

  static resolveProduct(productIds: string[]): EduzzProduct | null {
    const found = this.products().filter(product => productIds.includes(product.productId));
    if (found.length > 1) throw new EduzzWebhookError("AMBIGUOUS_PRODUCT", "Mais de um produto de assinatura na mesma notificação.", 422);
    return found[0] || null;
  }

  static resolvePlanFromProductId(productId: string | number | undefined): PaidPlanTier {
    const product = this.resolveProduct(productId == null ? [] : [String(productId)]);
    if (!product) throw new EduzzWebhookError("UNKNOWN_PRODUCT_ID", "Produto não configurado para acesso ao aplicativo.", 422);
    return product.plan;
  }

  static getCheckout(userEmail: string, plan: PaidPlanTier, billingPeriod: BillingPeriod) {
    const annual = billingPeriod === "annual";
    const key = `${plan.toUpperCase()}${annual ? "_ANNUAL" : ""}`;
    const configured = process.env[`EDUZZ_CHECKOUT_URL_${key}`]?.trim();
    const productId = process.env[`EDUZZ_PRODUCT_ID_${key}`]?.trim() || null;
    if (annual && !productId) {
      throw new EduzzWebhookError("CHECKOUT_NOT_CONFIGURED", "Este plano anual ainda não está disponível.", 503);
    }
    const founderUrl = annual ? "https://chk.eduzz.com/G92KNX1ZWE" : "https://chk.eduzz.com/E05NYXRG9X";
    const base = configured || (plan === "founder" ? founderUrl : productId ? `https://sun.eduzz.com/${encodeURIComponent(productId)}` : "");
    if (!base) throw new EduzzWebhookError("CHECKOUT_NOT_CONFIGURED", "Este plano ainda não possui checkout configurado.", 503);
    const url = new URL(base);
    if (url.protocol !== "https:" || !["chk.eduzz.com", "sun.eduzz.com"].includes(url.hostname)) throw new EduzzWebhookError("INVALID_CHECKOUT", "Checkout inválido.", 503);
    url.searchParams.set("email", userEmail.trim().toLowerCase());
    return { checkoutUrl: url.toString(), productId };
  }

  static computeSignature(body: string, secret: string): string {
    return crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
  }

  static verifyWebhookSignature(body: string, header: string | null | undefined): {ok: boolean; reason?: "NOT_CONFIGURED" | "MISSING_SIGNATURE" | "INVALID_SIGNATURE"} {
    const secret = process.env.EDUZZ_WEBHOOK_SECRET?.trim() || "";
    if (secret.length < 16) return {ok:false, reason:"NOT_CONFIGURED"};
    if (!header?.trim()) return {ok:false, reason:"MISSING_SIGNATURE"};
    const signature = header.trim().replace(/^sha256=/i, "").toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(signature)) return {ok:false, reason:"INVALID_SIGNATURE"};
    return crypto.timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(this.computeSignature(body, secret), "hex")) ? {ok:true} : {ok:false, reason:"INVALID_SIGNATURE"};
  }

  static parseWebhookEvent(payload: unknown): ParsedEduzzEvent {
    const root = obj(payload);
    const id = text(root.id) || text(root.event_id);
    const event = text(root.event);
    const data = obj(root.data);
    const result: ParsedEduzzEvent = {providerEventId:id || "", eventType:event || "legacy", kind:"ignored", productIds:[], occurredAt:date(root.sentDate), paidAt:null, currentPeriodEnd:null, newStatus:"PENDING", sanitizedPayload:"{}"};
    if (event === "ping") return {...result, kind:"ping"};
    if (event && !EVENTS.has(event)) return result;

    if (event) {
      if (!id || id.length > 160) throw new EduzzWebhookError("MISSING_EVENT_ID", "Identificador único do evento obrigatório.", 400);
      const contract = obj(data.contract || data.contractNullable);
      const customer = obj(data.customer || data.buyer);
      const isContract = event.startsWith("myeduzz.contract_");
      const products = isContract ? data.products : data.items;
      result.productIds = Array.isArray(products) ? [...new Set(products.map(p => text(isContract ? obj(p).id : obj(p).productId)).filter((p):p is string => Boolean(p)))] : [];
      result.subscriptionId = text(contract.id);
      result.email = text(customer.email)?.toLowerCase();
      result.userName = text(customer.name);
      result.invoiceId = isContract ? undefined : text(data.id);
      result.paidAt = date(data.paidAt) || date(data.paidAtNullable);
      if (isContract) {
        const status = mapEduzzStatusToLocal(contract.status);
        if (!status) throw new EduzzWebhookError("INVALID_SUBSCRIPTION_STATUS", "Status de contrato não reconhecido.", 400);
        result.kind = "contract";
        result.newStatus = status;
        result.occurredAt = date(contract.updatedAt) || date(contract.createdAt) || result.occurredAt;
        const recurrence = obj(contract.recurrence);
        result.currentPeriodEnd = date(recurrence.nextDue) || date(obj(contract.contentAccess).accessExpirationDate);
      } else if (event === "myeduzz.invoice_paid") {
        if (data.status !== "paid") throw new EduzzWebhookError("INCONSISTENT_PAYMENT", "Fatura não está paga.", 400);
        result.kind = "payment";
        result.newStatus = "ACTIVE";
        result.paidAt = date(data.paidAt) || date(data.paidAtNullable);
        result.occurredAt = result.paidAt || result.occurredAt;
      } else {
        if (event === "myeduzz.invoice_chargeback" && obj(data.chargeback || data.chargebackNullable).status === "rejected") return result;
        result.kind = "revoke";
        result.newStatus = "SUSPENDED";
      }
    } else {
      const legacy = root as EduzzWebhookPayload;
      const status = mapEduzzStatusToLocal(legacy.sub_status);
      const legacyId = text(legacy.event_id) || (text(legacy.trans_id) ? `${legacy.trans_id}:${legacy.sub_status}` : "");
      if (!legacyId || !status) throw new EduzzWebhookError("INVALID_PAYLOAD", "Evento de assinatura inválido.", 400);
      result.providerEventId = legacyId;
      result.eventType = String(legacy.sub_status);
      result.kind = "contract";
      result.newStatus = status;
      result.subscriptionId = text(legacy.sub_id);
      result.email = text(legacy.cus_email)?.toLowerCase();
      result.userName = text(legacy.cus_name);
      result.productIds = text(legacy.product_id) ? [String(legacy.product_id)] : [];
      result.currentPeriodEnd = date(legacy.next_billing_at);
    }
    if (result.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) throw new EduzzWebhookError("INVALID_EMAIL", "E-mail inválido.", 400);
    if (result.kind === "payment" && !result.paidAt) throw new EduzzWebhookError("MISSING_PAYMENT_DATE", "Data de pagamento ausente.", 422);
    if (!result.occurredAt) throw new EduzzWebhookError("MISSING_EVENT_DATE", "Data do evento ausente.", 422);
    const paid = obj(data.paid);
    const refund = obj(data.refund || data.refundNullable);
    const chargeback = obj(data.chargeback || data.chargebackNullable);
    result.sanitizedPayload = JSON.stringify({
      id: result.providerEventId, event: result.eventType, contractId: result.subscriptionId,
      invoiceId: result.invoiceId, productIds: result.productIds, status: result.newStatus,
      occurredAt: result.occurredAt?.toISOString(),
      paidCents: result.kind === "payment" ? brlCents(paid.value, paid.currency) : undefined,
      invoiceStatus: result.kind === "revoke" ? text(data.status) : undefined,
      chargebackStatus: text(chargeback.status),
      refundType: text(refund.type),
      refundCents: brlCents(refund.value, refund.currency),
      refundedAt: date(refund.refundedAt)?.toISOString(),
    });
    return result;
  }

  static periodEnd(paidAt: Date, months: number): Date {
    const end = new Date(paidAt);
    const day = end.getUTCDate();
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    end.setUTCDate(Math.min(day, lastDay));
    return end;
  }
}
