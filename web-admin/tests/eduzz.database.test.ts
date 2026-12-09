import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { config } from "dotenv";
import { prisma } from "@/lib/prisma";
import { EduzzService } from "@/services/eduzz/eduzz.service";
import { processEduzzEvent } from "@/services/eduzz/eduzz.processor";

config({path:".env.local",quiet:true});
config({quiet:true});
const enabled=process.env.EDUZZ_RUN_DB_TEST === "1";
const prefix=`qa-eduzz-${randomUUID()}`;
const authId=randomUUID();
const time=new Date(Date.now()-60_000);
let userId="";
const stamp=(seconds:number)=>new Date(time.getTime()+seconds*1000).toISOString();
const contractId=(annual=false)=>`${prefix}-${annual?"annual":"monthly"}`;
function invoice(id:string,event:string,annual=false,seconds=0) {
  return {id:`${prefix}-${id}`,event,sentDate:stamp(seconds),data:{id:`${prefix}-invoice-${annual?"annual":"monthly"}`,status:"paid",paidAt:stamp(annual?10:0),buyer:{email:`${prefix}@example.invalid`,name:"QA Eduzz — temporário"},items:[{productId:annual?"3148129":"3129285"}],contract:{id:contractId(annual)}}};
}
async function currentPlan() {
  return prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${authId}, true)`;
    await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
    const rows=await tx.$queryRaw<{plan:string;profilePlan:string}[]>`SELECT public.current_user_plan_tier() AS plan, public.get_my_profile()->>'planTier' AS "profilePlan"`;
    expect(rows[0].profilePlan).toBe(rows[0].plan);
    return rows[0].plan;
  });
}

describe.skipIf(!enabled)("Eduzz — real database, synthetic customer only",()=>{
  beforeAll(async()=>{
    const user=await prisma.user.create({data:{authUserId:authId,email:`${prefix}@example.invalid`,name:"QA Eduzz — temporário",role:"USER",planTier:"free",status:"Ativo"}});
    userId=user.id;
  });
  afterAll(async()=>{
    if(userId){await prisma.auditLog.deleteMany({where:{actorUserId:userId}});await prisma.user.delete({where:{id:userId}});}
    const unlinked = await prisma.user.findUnique({ where: { email: `${prefix}-unlinked@example.invalid` }, select: { id: true } });
    if (unlinked) {
      await prisma.auditLog.deleteMany({ where: { actorUserId: unlinked.id } });
      await prisma.user.delete({ where: { id: unlinked.id } });
    }
    await prisma.webhookEvent.deleteMany({where:{providerEventId:{startsWith:prefix}}});
    await prisma.$disconnect();
  });
  it("deduplicates concurrent payment deliveries, renews access, preserves another paid contract and enforces expiry through RPC/RLS",async()=>{
    const payment=EduzzService.parseWebhookEvent(invoice("payment","myeduzz.invoice_paid"));
    await Promise.all([processEduzzEvent(payment),processEduzzEvent(payment)]);
    expect(await prisma.webhookEvent.count({where:{providerEventId:payment.providerEventId}})).toBe(1);
    expect((await prisma.user.findUniqueOrThrow({where:{id:userId}})).planTier).toBe("founder");
    expect(await currentPlan()).toBe("founder");

    const annual=EduzzService.parseWebhookEvent(invoice("annual-payment","myeduzz.invoice_paid",true,10));
    await processEduzzEvent(annual);
    const sub=await prisma.subscription.findUniqueOrThrow({where:{providerSubscriptionId:contractId(true)}});
    expect(sub.currentPeriodEnd?.getTime()).toBe(EduzzService.periodEnd(new Date(stamp(10)),12).getTime());
    const refund=invoice("monthly-refund","myeduzz.invoice_refunded",false,20);
    await processEduzzEvent(EduzzService.parseWebhookEvent(refund));
    expect((await prisma.subscription.findUniqueOrThrow({where:{providerSubscriptionId:contractId()}})).status).toBe("SUSPENDED");
    expect(await currentPlan()).toBe("founder");

    const cancel={id:`${prefix}-cancel`,event:"myeduzz.contract_updated",sentDate:stamp(30),data:{products:[{id:"3148129"}],customer:{email:`${prefix}@example.invalid`},contract:{id:contractId(true),status:"canceled",updatedAt:stamp(30),recurrence:{nextDue:sub.currentPeriodEnd?.toISOString()}}}};
    await processEduzzEvent(EduzzService.parseWebhookEvent(cancel));
    expect(await currentPlan()).toBe("founder");
    const stale=await processEduzzEvent(annual);
    expect(stale).toMatchObject({ignored:true,reason:"duplicate"});

    const animals=await prisma.animal.findMany({take:2,select:{id:true}});
    expect(animals.length).toBe(2);
    await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${authId}, true)`;
      await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
      await tx.favoriteAnimal.create({data:{userId,animalId:animals[0].id}});
    });
    await prisma.subscription.update({where:{id:sub.id},data:{currentPeriodEnd:new Date(Date.now()-1000)}});
    expect(await currentPlan()).toBe("free");
    await expect(prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${authId}, true)`;
      await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
      await tx.favoriteAnimal.create({data:{userId,animalId:animals[1].id}});
    })).rejects.toThrow();
  },30000);

  it("waits for a unique contract before accepting a signed-provider invoice that omits it", async () => {
    const email = `${prefix}-unlinked@example.invalid`;
    const user = await prisma.user.create({ data: { email, name: "QA Eduzz — fatura sem contrato" } });
    const base = invoice("no-contract", "myeduzz.invoice_paid", false, 25);
    const payment = EduzzService.parseWebhookEvent({ ...base, data: { ...base.data, buyer: { email }, contract: null } });
    await expect(processEduzzEvent(payment)).rejects.toMatchObject({ code: "UNRESOLVED_INVOICE_CONTRACT" });
    expect(await prisma.webhookEvent.count({ where: { providerEventId: payment.providerEventId } })).toBe(0);

    const providerSubscriptionId = `${prefix}-matched-contract`;
    const subscription = await prisma.subscription.create({ data: {
      userId: user.id, provider: "eduzz", plan: "founder", status: "PENDING",
      providerProductId: "3129285", providerSubscriptionId,
    } });
    await expect(processEduzzEvent(payment)).resolves.toMatchObject({ success: true });
    expect(await prisma.subscription.findUniqueOrThrow({ where: { id: subscription.id } })).toMatchObject({
      status: "ACTIVE", providerSubscriptionId, lastPaymentAt: new Date(stamp(0)), lastInvoiceId: base.data.id,
    });
    await expect(processEduzzEvent(payment)).resolves.toMatchObject({ reason: "duplicate" });

    await prisma.subscription.create({ data: {
      userId: user.id, provider: "eduzz", plan: "founder", status: "PENDING",
      providerProductId: "3129285", providerSubscriptionId: `${prefix}-another-contract`,
    } });
    await expect(processEduzzEvent({ ...payment, providerEventId: `${prefix}-ambiguous` })).rejects.toMatchObject({ code: "UNRESOLVED_INVOICE_CONTRACT" });
  }, 30000);
});
