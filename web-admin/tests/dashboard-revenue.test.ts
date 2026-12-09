import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadDashboardStats } from "@/lib/dashboard-data";
import { EduzzService } from "@/services/eduzz/eduzz.service";

const { findUsers, findEvents } = vi.hoisted(() => ({ findUsers: vi.fn(), findEvents: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  animal: { count: async () => 0 }, breeder: { count: async () => 0 }, auction: { count: async () => 0 },
  user: { count: async () => 1, findMany: findUsers },
  webhookEvent: { findMany: findEvents },
} }));

const now = new Date("2026-11-19T12:00:00Z");
const monthly = {
  provider: "eduzz", plan: "founder", status: "ACTIVE", providerProductId: "3129285",
  providerSubscriptionId: "contract-monthly", currentPeriodEnd: new Date("2026-12-19T00:00:00Z"),
  lastPaymentAt: new Date("2026-11-19T11:00:00Z"), canceledAt: null, accessRevokedAt: null,
};
const annual = { ...monthly, providerSubscriptionId: "contract-annual", providerProductId: "3148129" };

beforeEach(() => {
  vi.stubEnv("EDUZZ_PRODUCT_ID_FOUNDER", "3129285");
  vi.stubEnv("EDUZZ_PRODUCT_ID_FOUNDER_ANNUAL", "3148129");
  findEvents.mockResolvedValue([]);
});

it("uses paid amounts once per invoice and deducts finalized reversals without relying on current subscriptions", async () => {
  findUsers.mockResolvedValue([]);
  const invoice = (id: string, productId: string, paid?: number, overrides = {}) => ({
    id, status: "paid", paidAt: now.toISOString(), items: [{ productId }],
    price: { currency: "BRL", value: 999 }, paid: { currency: "BRL", value: paid }, ...overrides,
  });
  const webhook = (event: string, id: string, data: object) => {
    const parsed = EduzzService.parseWebhookEvent({ id, event: `myeduzz.invoice_${event}`, sentDate: now.toISOString(), data });
    return { eventType: parsed.eventType, payloadSummary: parsed.sanitizedPayload };
  };
  const annualPayment = invoice("annual-invoice", "3148129", 289);
  const partialRefund = { ...annualPayment, status: "refunded", refund: { type: "partial", currency: "BRL", value: 20, refundedAt: now.toISOString() } };
  findEvents.mockResolvedValue([
    webhook("refunded", "refunded", invoice("refunded-invoice", "3129285", 29.9, { status: "refunded", refund: { type: "common" } })),
    webhook("paid", "monthly", invoice("monthly-invoice", "3129285", 29.9)),
    webhook("paid", "annual", annualPayment),
    webhook("paid", "annual-duplicate", annualPayment),
    webhook("refunded", "partial-refund", partialRefund),
    webhook("refunded", "partial-refund-duplicate", partialRefund),
    webhook("paid", "unknown", invoice("unknown-invoice", "3129285")),
    webhook("paid", "non-brl", invoice("usd-invoice", "3129285", 100, { paid: { currency: "USD", value: 100 } })),
    webhook("paid", "unrelated", invoice("other-invoice", "unrelated", 29.9)),
    webhook("paid", "already-refunded", invoice("refunded-invoice", "3129285", 29.9)),
    webhook("paid", "charged-back", invoice("charged-back-invoice", "3129285", 29.9)),
    webhook("chargeback", "pending-chargeback", { id: "monthly-invoice", status: "paid", chargeback: { status: "underReview" } }),
    webhook("chargeback", "final-chargeback", { id: "charged-back-invoice", status: "refunded", chargeback: { status: "refunded" } }),
  ]);

  const stats = await loadDashboardStats(now);
  expect(stats.accumulatedRevenue).toEqual({ totalCents: 29890, invoiceCount: 2, unreconciledCount: 2 });
  expect(stats.revenue.every(plan => plan.value === 0)).toBe(true);
});
afterEach(() => vi.unstubAllEnvs());

it("counts confirmed monthly and annual contracts and excludes unpaid or non-renewing records", async () => {
  findUsers.mockResolvedValue([
    { createdAt: now, status: "Ativo", planTier: "founder", subscriptions: [
      monthly,
      annual,
      { ...monthly, lastPaymentAt: null },
      { ...monthly, provider: "manual_admin" },
      { ...monthly, status: "PENDING", providerSubscriptionId: null },
      { ...monthly, status: "PAST_DUE" },
      { ...monthly, status: "CANCELED", canceledAt: now },
      { ...monthly, accessRevokedAt: now },
      { ...monthly, currentPeriodEnd: now },
      { ...monthly, currentPeriodEnd: null },
      { ...monthly, providerProductId: "other-product" },
    ] },
    { createdAt: now, status: "Bloqueado", planTier: "founder", subscriptions: [monthly] },
  ]);

  const stats = await loadDashboardStats(now);
  expect(stats.revenue).toEqual([
    { name: "Plano mensal", value: 29.9, contracts: 1 },
    { name: "Plano anual", value: 24.92, contracts: 1 },
  ]);
});
