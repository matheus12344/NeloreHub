import { NextResponse } from "next/server";
import { EduzzService, EduzzWebhookError } from "@/services/eduzz/eduzz.service";
import { processEduzzEvent } from "@/services/eduzz/eduzz.processor";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
const MAX_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, MAX_BYTES);
  if (tooLarge) return tooLarge;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > MAX_BYTES) return NextResponse.json({error:"Payload excede limite permitido."},{status:413});
    const verification = EduzzService.verifyWebhookSignature(body, request.headers.get("x-signature") || request.headers.get("x-eduzz-signature"));
    if (!verification.ok) return NextResponse.json({error:"Webhook não autenticado."},{status:verification.reason === "NOT_CONFIGURED" ? 503 : 401});
    // Authenticate before rate limiting so forged requests cannot exhaust the
    // quota assigned to legitimate provider deliveries.
    const limited = checkRateLimit(request, "eduzz_verified", 300, 60_000);
    if (limited) return limited;
    let payload: unknown;
    try { payload = JSON.parse(body); } catch { return NextResponse.json({error:"JSON inválido."},{status:400}); }
    return NextResponse.json(await processEduzzEvent(EduzzService.parseWebhookEvent(payload)));
  } catch (error) {
    if (error instanceof EduzzWebhookError) return NextResponse.json({error:error.message,code:error.code},{status:error.status});
    // Avoid logging webhook bodies, buyer data or credentials.
    console.error("Eduzz webhook processing failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({error:"Falha temporária. Reenvie o evento."},{status:500});
  }
}
