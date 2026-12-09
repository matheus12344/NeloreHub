export interface AccessSubscription {
  plan: string;
  status: string;
  currentPeriodEnd: Date | null;
  accessRevokedAt?: Date | null;
}

const rank: Record<string, number> = {free:0, starter:1, pro:2, vip:3, founder:4};

export function subscriptionGrantsAccess(sub: AccessSubscription, now = new Date()): boolean {
  if (sub.accessRevokedAt || !rank[sub.plan]) return false;
  if (sub.status === "CANCELED") return Boolean(sub.currentPeriodEnd && sub.currentPeriodEnd > now);
  return sub.status === "ACTIVE" && (!sub.currentPeriodEnd || sub.currentPeriodEnd > now);
}

export function effectivePlan(subscriptions: AccessSubscription[], manualPlan = "free", now = new Date()): string {
  if (!subscriptions.length) return rank[manualPlan] ? manualPlan : "free";
  return subscriptions.filter(sub => subscriptionGrantsAccess(sub, now)).reduce((best, sub) => (rank[sub.plan] || 0) > (rank[best] || 0) ? sub.plan : best, "free");
}

export function confirmedAppSubscription(sub: AccessSubscription & {
  provider: string;
  providerSubscriptionId: string | null;
  lastPaymentAt: Date | null;
}, now = new Date()): boolean {
  return sub.provider === "eduzz" && Boolean(sub.providerSubscriptionId && sub.lastPaymentAt && sub.currentPeriodEnd) &&
    subscriptionGrantsAccess(sub, now);
}
