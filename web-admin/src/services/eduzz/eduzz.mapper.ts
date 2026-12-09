import { LocalSubscriptionStatus } from "./eduzz.types";

export function mapEduzzStatusToLocal(
  eduzzStatus: unknown
): LocalSubscriptionStatus | null {
  if (typeof eduzzStatus !== "string" || !eduzzStatus.trim()) {
    return null;
  }

  switch (eduzzStatus.trim()) {
    case "upToDate":
      return "ACTIVE";
    case "awaitingPayment":
    case "trial":
      return "PENDING";
    case "late":
    case "defaulter":
      return "PAST_DUE";
    case "canceled":
      return "CANCELED";
    case "suspended":
      return "SUSPENDED";
    case "finished":
    case "free":
      return "EXPIRED";
    default:
      return null;
  }
}
