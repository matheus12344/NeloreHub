export type EduzzWebhookStatus =
  | "upToDate"
  | "awaitingPayment"
  | "late"
  | "defaulter"
  | "canceled"
  | "suspended"
  | "finished";

export type PaidPlanTier = "starter" | "pro" | "vip" | "founder";
export type BillingPeriod = "monthly" | "annual";

export interface EduzzWebhookPayload {
  api_key?: string;
  event_id?: string;
  trans_status?: number;
  sub_status?: EduzzWebhookStatus | string;
  sub_id?: string;
  cus_email?: string;
  cus_name?: string;
  trans_id?: string;
  trans_key?: string;
  product_id?: string | number;
  next_billing_at?: string;
}

export type LocalSubscriptionStatus =
  | "ACTIVE"
  | "PENDING"
  | "PAST_DUE"
  | "CANCELED"
  | "SUSPENDED"
  | "EXPIRED";

export interface ParsedEduzzEvent {
  providerEventId: string;
  eventType: string;
  kind: "ping" | "ignored" | "contract" | "payment" | "revoke";
  subscriptionId?: string;
  invoiceId?: string;
  email?: string;
  userName?: string;
  productIds: string[];
  occurredAt: Date | null;
  paidAt: Date | null;
  currentPeriodEnd: Date | null;
  newStatus: LocalSubscriptionStatus;
  sanitizedPayload: string;
}
