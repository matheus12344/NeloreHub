import { config } from 'dotenv';
import { randomUUID, createHmac } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

config({path:'.env.local',quiet:true});
config({quiet:true});
if(process.env.EDUZZ_RUN_LIVE_TEST !== '1') throw new Error('Execute somente com EDUZZ_RUN_LIVE_TEST=1; usa um cliente fictício e remove apenas seus próprios registros.');
const db=new PrismaClient();
const prefix='qa-eduzz-live-'+randomUUID();
const email=prefix+'@example.invalid';
const started=new Date(Date.now()-60_000);
const date=seconds=>new Date(started.getTime()+seconds*1000).toISOString();
let userId;
const checks=[];
function payload(label,event,annual=false,seconds=0) {
  return {id:prefix+'-'+label,event,sentDate:date(seconds),data:{id:prefix+'-invoice-'+(annual?'annual':'monthly'),status:'paid',paidAt:date(annual?40:0),buyer:{email,name:'QA Eduzz — teste automatizado'},items:[{productId:annual?'3148129':'3129285'}],contract:{id:prefix+'-contract-'+(annual?'annual':'monthly')}}};
}
async function send(payload,signed=true) {
  const body=JSON.stringify(payload);
  const signature=createHmac('sha256',process.env.EDUZZ_WEBHOOK_SECRET).update(body).digest('hex');
  const response=await fetch('https://nelorehub.vercel.app/api/webhooks/eduzz',{method:'POST',headers:{'Content-Type':'application/json',...(signed?{'x-signature':signature}:{})},body});
  return {status:response.status,data:await response.json()};
}
async function plan(){return (await db.user.findUniqueOrThrow({where:{id:userId},select:{planTier:true}})).planTier;}
try {
  const user=await db.user.create({data:{email,name:'QA Eduzz — teste automatizado',role:'USER',planTier:'free',status:'Ativo'}});userId=user.id;
  const payment=payload('payment','myeduzz.invoice_paid');
  assert.equal((await send(payment,false)).status,401);checks.push('unsigned_rejected');
  assert.equal((await send(payment)).status,200);assert.equal(await plan(),'founder');checks.push('monthly_payment_activates_existing_account');
  assert.equal(await db.user.count({where:{email}}),1);
  const duplicate=await send(payment);assert.equal(duplicate.data.reason,'duplicate');assert.equal(await db.webhookEvent.count({where:{providerEventId:payment.id}}),1);checks.push('duplicate_delivery_ignored');
  const canceled={id:prefix+'-cancel',event:'myeduzz.contract_updated',sentDate:date(20),data:{customer:{email},products:[{id:'3129285'}],contract:{id:payment.data.contract.id,status:'canceled',updatedAt:date(20)}}};
  assert.equal((await send(canceled)).status,200);assert.equal(await plan(),'founder');checks.push('cancel_keeps_paid_period');
  const refund=payload('refund','myeduzz.invoice_refunded',false,30);
  assert.equal((await send(refund)).status,200);assert.equal(await plan(),'free');checks.push('refund_revokes_access');
  await send(payment);assert.equal(await plan(),'free');checks.push('replay_does_not_reactivate');
  const annual=payload('annual','myeduzz.invoice_paid',true,40);
  assert.equal((await send(annual)).status,200);assert.equal(await plan(),'founder');
  const sub=await db.subscription.findUniqueOrThrow({where:{providerSubscriptionId:annual.data.contract.id}});
  const nextYear=new Date(annual.data.paidAt);nextYear.setUTCFullYear(nextYear.getUTCFullYear()+1);
  assert.equal(sub.currentPeriodEnd.toISOString(),nextYear.toISOString());checks.push('annual_payment_grants_twelve_months');
  const unauth=await fetch('https://nelorehub.vercel.app/api/subscription',{headers:{Origin:'https://nelorehubapp.vercel.app'}});
  assert.equal(unauth.status,401);assert.equal(unauth.headers.get('access-control-allow-origin'),'https://nelorehubapp.vercel.app');checks.push('app_origin_allowed_authentication_required');
  writeFileSync('docs/eduzz-live-verification.json',JSON.stringify({verifiedAt:new Date().toISOString(),endpoint:'https://nelorehub.vercel.app/api/webhooks/eduzz',syntheticCustomerOnly:true,checks},null,2));
  console.log(JSON.stringify({passed:checks.length,checks}));
} finally {
  if(userId){await db.auditLog.deleteMany({where:{actorUserId:userId}});await db.user.delete({where:{id:userId}});}
  await db.webhookEvent.deleteMany({where:{providerEventId:{startsWith:prefix}}});
  await db.$disconnect();
  console.log('Cliente fictício e seus registros temporários removidos. Nenhuma compra ou cobrança foi realizada.');
}
