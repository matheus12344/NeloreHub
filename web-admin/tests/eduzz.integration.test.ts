import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Subscription } from "@prisma/client";
import { EduzzService } from "@/services/eduzz/eduzz.service";
import { subscriptionUpdate } from "@/services/eduzz/eduzz.processor";
import { effectivePlan, subscriptionGrantsAccess } from "@/lib/subscription-access";
import { POST } from "@/app/api/webhooks/eduzz/route";

vi.mock("@/lib/prisma", () => ({prisma:{}}));
const secret = "eduzz-testing-secret-at-least-32-characters";
const now = new Date("2026-11-17T12:00:00Z");
const product = {productId:"3129285",plan:"founder" as const,months:1};
function invoice(event = "myeduzz.invoice_paid", productId = "3129285") {
  return {id:"event-1",event,sentDate:now.toISOString(),data:{id:"invoice-1",status:"paid",paidAt:now.toISOString(),buyer:{email:"qa@example.invalid",name:"QA",document:"must-not-be-stored"},producer:{originSecret:"must-not-be-stored"},items:[{productId}],contract:{id:"contract-1"}}};
}
function contract(status = "upToDate", updatedAt = now.toISOString()) {
  return {id:"contract-event-1",event:"myeduzz.contract_updated",sentDate:updatedAt,data:{products:[{id:"3129285"}],customer:{email:"QA@EXAMPLE.INVALID"},contract:{id:"contract-1",status,updatedAt,recurrence:{nextDue:"2026-12-17T12:00:00Z"}}}};
}
function stored(overrides: Partial<Subscription> = {}): Subscription {
  return {id:"sub-1",userId:"user-1",provider:"eduzz",providerSubscriptionId:"contract-1",providerProductId:"3129285",plan:"founder",status:"ACTIVE",currentPeriodEnd:new Date("2026-12-17T12:00:00Z"),canceledAt:null,createdAt:now,updatedAt:now,lastProviderEventAt:now,lastPaymentAt:now,lastInvoiceId:"invoice-1",accessRevokedAt:null,...overrides};
}
beforeEach(() => {vi.stubEnv("EDUZZ_PRODUCT_ID_FOUNDER","3129285");vi.stubEnv("EDUZZ_PRODUCT_ID_FOUNDER_ANNUAL","3148129");vi.stubEnv("EDUZZ_WEBHOOK_SECRET",secret);});
afterEach(() => vi.unstubAllEnvs());

describe("Eduzz current webhook protocol", () => {
  it("authenticates x-signature and handles the provider ping without database writes", async () => {
    const body = JSON.stringify({id:"ping-1",event:"ping",data:{message:"ping"},sentDate:now.toISOString()});
    const response = await POST(new Request("https://example.invalid/api/webhooks/eduzz",{method:"POST",body,headers:{"x-signature":EduzzService.computeSignature(body,secret)}}));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({received:true,reason:"ping"});
  });
  it("rejects unsigned payments, tampered bodies and unconfigured secrets", async () => {
    const body = JSON.stringify(invoice());
    const signature = EduzzService.computeSignature(body,secret);
    expect((await POST(new Request("https://example.invalid",{method:"POST",body}))).status).toBe(401);
    expect(EduzzService.verifyWebhookSignature(body+" ",signature).ok).toBe(false);
    vi.stubEnv("EDUZZ_WEBHOOK_SECRET","");
    expect((await POST(new Request("https://example.invalid",{method:"POST",body}))).status).toBe(503);
  });
  it("reads nested invoice fields and retains no buyer document, email or provider secret in the summary", () => {
    const parsed = EduzzService.parseWebhookEvent(invoice());
    expect(parsed).toMatchObject({kind:"payment",subscriptionId:"contract-1",invoiceId:"invoice-1",email:"qa@example.invalid",newStatus:"ACTIVE",productIds:["3129285"]});
    expect(parsed.sanitizedPayload).not.toContain("must-not-be-stored");
    expect(parsed.sanitizedPayload).not.toContain("qa@example.invalid");
  });
  it("reads the contract status and authoritative next due date", () => {
    const parsed = EduzzService.parseWebhookEvent(contract());
    expect(parsed.email).toBe("qa@example.invalid");
    expect(parsed.currentPeriodEnd?.toISOString()).toBe("2026-12-17T12:00:00.000Z");
    expect(parsed.kind).toBe("contract");
  });
  it("maps real monthly and annual IDs to the same founder tier; other products and checkout hashes grant nothing", () => {
    expect(EduzzService.resolveProduct(["3148129"])).toMatchObject({plan:"founder",months:12});
    expect(EduzzService.resolveProduct(["3129285"])).toMatchObject({plan:"founder",months:1});
    expect(EduzzService.resolveProduct(["2966247"])).toBeNull();
    expect(EduzzService.resolveProduct(["E05NYXRG9X"])).toBeNull();
  });
  it("pairs founder checkout URLs with their matching products and prefills the same email", () => {
    vi.stubEnv("EDUZZ_CHECKOUT_URL_FOUNDER", "");
    vi.stubEnv("EDUZZ_CHECKOUT_URL_FOUNDER_ANNUAL", "");
    const monthly = EduzzService.getCheckout("QA@EXAMPLE.INVALID", "founder", "monthly");
    const annual = EduzzService.getCheckout("QA@EXAMPLE.INVALID", "founder", "annual");
    expect(monthly.productId).toBe("3129285");
    expect(annual.productId).toBe("3148129");
    expect(new URL(monthly.checkoutUrl).pathname).toBe("/E05NYXRG9X");
    expect(new URL(annual.checkoutUrl).pathname).toBe("/G92KNX1ZWE");
    expect(new URL(annual.checkoutUrl).searchParams.get("email")).toBe("qa@example.invalid");
    vi.stubEnv("EDUZZ_PRODUCT_ID_FOUNDER_ANNUAL", "");
    expect(() => EduzzService.getCheckout("qa@example.invalid", "founder", "annual")).toThrow(/ainda não está disponível/);
  });
  it("ignores signed events for a course without touching subscriber records", async () => {
    const body=JSON.stringify(invoice("myeduzz.invoice_paid","2966247"));
    const response=await POST(new Request("https://example.invalid",{method:"POST",body,headers:{"x-signature":EduzzService.computeSignature(body,secret)}}));
    expect(await response.json()).toMatchObject({received:true,ignored:true,reason:"unrelated_product"});
  });
  it("refuses inconsistent payments and missing paid dates", () => {
    const payload=invoice();payload.data.status="waitingPayment";
    expect(()=>EduzzService.parseWebhookEvent(payload)).toThrow("Fatura não está paga");
    payload.data.status="paid";payload.data.paidAt="";
    expect(()=>EduzzService.parseWebhookEvent(payload)).toThrow("Data de pagamento ausente");
  });
});

describe("paid subscription lifecycle", () => {
  it("grants one monthly period on a confirmed payment, and redelivery does not add another month", () => {
    const event=EduzzService.parseWebhookEvent(invoice());
    const first=subscriptionUpdate(event,product,null,now)!;
    expect(first.currentPeriodEnd?.toISOString()).toBe("2026-12-17T12:00:00.000Z");
    expect(subscriptionGrantsAccess(first,now)).toBe(true);
    expect(subscriptionUpdate(event,product,stored(first),now)?.currentPeriodEnd).toEqual(first.currentPeriodEnd);
  });
  it("grants 12 months for annual payment and clamps month/year ends correctly", () => {
    const event=EduzzService.parseWebhookEvent(invoice("myeduzz.invoice_paid","3148129"));
    expect(subscriptionUpdate(event,{...product,months:12},null,now)?.currentPeriodEnd?.toISOString()).toBe("2027-11-17T12:00:00.000Z");
    expect(EduzzService.periodEnd(new Date("2027-01-31T10:00:00Z"),1).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(EduzzService.periodEnd(new Date("2028-02-29T10:00:00Z"),12).toISOString()).toBe("2029-02-28T10:00:00.000Z");
  });
  it("keeps a canceled subscriber through the already-paid period and expires on its exact end", () => {
    const canceled=subscriptionUpdate(EduzzService.parseWebhookEvent(contract("canceled","2026-11-18T12:00:00Z")),product,stored(),now)!;
    expect(subscriptionGrantsAccess(canceled,now)).toBe(true);
    expect(subscriptionGrantsAccess(canceled,new Date("2026-12-17T12:00:00Z"))).toBe(false);
    const unpaid=subscriptionUpdate(EduzzService.parseWebhookEvent(contract("canceled")),product,null,now)!;
    expect(subscriptionGrantsAccess(unpaid,now)).toBe(false);
  });
  it("stale payment cannot reactivate a canceled contract", () => {
    expect(subscriptionUpdate(EduzzService.parseWebhookEvent(invoice()),product,stored({status:"CANCELED",lastProviderEventAt:new Date("2026-11-18T12:00:00Z")}),now)).toBeNull();
  });
  it("refund revokes access and a later informational contract update cannot restore it", () => {
    const payload=invoice("myeduzz.invoice_refunded");payload.sentDate="2026-11-18T12:00:00Z";
    const revoked=subscriptionUpdate(EduzzService.parseWebhookEvent(payload),product,stored(),now)!;
    expect(subscriptionGrantsAccess(revoked,now)).toBe(false);
    expect(subscriptionUpdate(EduzzService.parseWebhookEvent(contract("upToDate","2026-11-19T12:00:00Z")),product,stored(revoked),now)).toBeNull();
  });
  it("a refund for an older invoice does not revoke a newer paid cycle", () => {
    const payload=invoice("myeduzz.invoice_refunded");payload.sentDate="2027-01-01T12:00:00Z";
    expect(subscriptionUpdate(EduzzService.parseWebhookEvent(payload),product,stored({lastPaymentAt:new Date("2026-12-17T12:00:00Z")}),now)).toBeNull();
  });
  it("refund still revokes when a later informational contract update was delivered first", () => {
    const payload=invoice("myeduzz.invoice_refunded");payload.sentDate="2026-11-18T12:00:00Z";
    const result=subscriptionUpdate(EduzzService.parseWebhookEvent(payload),product,stored({lastProviderEventAt:new Date("2026-11-19T12:00:00Z")}),now)!;
    expect(result.status).toBe("SUSPENDED");
    expect(subscriptionGrantsAccess(result,now)).toBe(false);
    expect(result.lastProviderEventAt.toISOString()).toBe("2026-11-19T12:00:00.000Z");
  });
  it("a new monthly payment after an annual refund cannot reuse the refunded annual expiry", () => {
    const payload=invoice();payload.data.paidAt="2026-11-20T12:00:00Z";payload.sentDate=payload.data.paidAt;
    const result=subscriptionUpdate(EduzzService.parseWebhookEvent(payload),product,stored({currentPeriodEnd:new Date("2027-11-17T12:00:00Z"),accessRevokedAt:new Date("2026-11-18T12:00:00Z"),lastProviderEventAt:new Date("2026-11-18T12:00:00Z"),status:"SUSPENDED"}),now)!;
    expect(result.currentPeriodEnd?.toISOString()).toBe("2026-12-20T12:00:00.000Z");
  });
  it("a pending checkout cannot mask an active subscription; expired and late plans grant nothing", () => {
    expect(effectivePlan([stored({status:"PENDING"}),stored()],"free",now)).toBe("founder");
    expect(effectivePlan([stored({currentPeriodEnd:new Date("2026-11-16")})],"founder",now)).toBe("free");
    expect(effectivePlan([stored({status:"PAST_DUE"})],"founder",now)).toBe("free");
  });
});
