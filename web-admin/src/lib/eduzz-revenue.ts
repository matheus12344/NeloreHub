export const eduzzRevenueEventTypes = [
  "myeduzz.invoice_paid",
  "myeduzz.invoice_refunded",
  "myeduzz.invoice_chargeback",
];

export function brlCents(value: unknown, currency: unknown): number | undefined {
  if (currency !== "BRL" || typeof value !== "number" || value < 0) return;
  const cents = Math.round(value * 100);
  if (Number.isSafeInteger(cents)) return cents;
}

type InvoiceSummary = {
  invoiceId?: string;
  productIds?: string[];
  paidCents?: number;
  invoiceStatus?: string;
  chargebackStatus?: string;
  refundType?: string;
  refundCents?: number;
  refundedAt?: string;
};

export function summarizeEduzzRevenue(
  events: { eventType: string; payloadSummary: string }[],
  productIds: (string | undefined)[],
) {
  const founderProducts = new Set(productIds.filter(Boolean));
  const payments = new Map<string, number | undefined>();
  const reversed = new Set<string>();
  const partialRefunds = new Map<string, Map<string, number>>();
  const unverifiedRefunds = new Set<string>();

  for (const { eventType, payloadSummary } of events) {
    let summary: InvoiceSummary | null;
    try {
      summary = JSON.parse(payloadSummary);
    } catch {
      continue;
    }
    if (!summary || typeof summary.invoiceId !== "string" || !summary.invoiceId) continue;
    const id = summary.invoiceId;

    if (eventType === "myeduzz.invoice_paid") {
      const products = summary.productIds;
      if (!Array.isArray(products) || !products.some(product => founderProducts.has(product))) continue;
      // The invoice total is usable only when the whole invoice belongs to the plans.
      const cents = products.every(product => founderProducts.has(product)) ? summary.paidCents : undefined;
      if (typeof cents === "number" && Number.isSafeInteger(cents) && cents >= 0) payments.set(id, cents);
      else if (!payments.has(id)) payments.set(id, undefined);
    } else if (eventType === "myeduzz.invoice_refunded") {
      if (summary.refundType === "common") {
        reversed.add(id);
      } else if (summary.refundType === "partial" && summary.refundedAt && typeof summary.refundCents === "number" && Number.isSafeInteger(summary.refundCents) && summary.refundCents >= 0) {
        const refunds = partialRefunds.get(id) ?? new Map<string, number>();
        refunds.set(summary.refundedAt, summary.refundCents);
        partialRefunds.set(id, refunds);
      } else {
        unverifiedRefunds.add(id);
      }
    } else if (eventType === "myeduzz.invoice_chargeback") {
      if (summary.chargebackStatus === "refunded" || summary.invoiceStatus === "refunded") reversed.add(id);
      else if (!summary.chargebackStatus && !summary.invoiceStatus) unverifiedRefunds.add(id);
    }
  }

  let totalCents = 0;
  let invoiceCount = 0;
  let unreconciledCount = 0;
  for (const [id, paidCents] of payments) {
    if (reversed.has(id)) continue;
    if (paidCents === undefined || unverifiedRefunds.has(id)) {
      unreconciledCount++;
      continue;
    }
    const refundCents = [...(partialRefunds.get(id)?.values() ?? [])].reduce((total, cents) => total + cents, 0);
    totalCents += Math.max(0, paidCents - refundCents);
    invoiceCount++;
  }
  return { totalCents, invoiceCount, unreconciledCount };
}
