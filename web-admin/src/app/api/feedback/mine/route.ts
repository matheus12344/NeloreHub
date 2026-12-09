import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireFounderFeedback } from "@/lib/auth/feedback-auth";
import { handleAuthError } from "@/lib/auth/server-auth";
import { handleCorsPreflight, withPrivateCors } from "@/lib/security/cors";
import { checkMaxContentLength, checkRateLimit, parsePagination } from "@/lib/security/rate-limit";

const reportSelect = {
  id: true, type: true, title: true, description: true, status: true, createdAt: true,
  responseText: true, responseVersion: true, responsePublishedAt: true, responseReadAt: true,
} as const;

export function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(request: Request) {
  try {
    const { userId } = await requireFounderFeedback(request);
    const limited = checkRateLimit(request, "feedback_inbox", 60, 60_000, userId);
    if (limited) return withPrivateCors(request, limited);
    const { searchParams } = new URL(request.url);

    if (searchParams.get("badge") === "true") {
      const unread = await prisma.feedbackReport.findFirst({
        where: { userId, responseReadAt: null, responsePublishedAt: { not: null } },
        select: { id: true },
        orderBy: [{ responsePublishedAt: "desc" }, { id: "desc" }],
      });
      return withPrivateCors(request, NextResponse.json({ unreadReportId: unread?.id ?? null }));
    }

    const id = searchParams.get("id");
    if (id) {
      const report = await prisma.feedbackReport.findFirst({ where: { userId, id }, select: reportSelect });
      return withPrivateCors(request, report
        ? NextResponse.json({ report })
        : NextResponse.json({ error: "Relato não encontrado." }, { status: 404 }));
    }

    const { take, skip } = parsePagination(searchParams, 15, 30);
    const reports = await prisma.feedbackReport.findMany({
      where: { userId },
      select: reportSelect,
      orderBy: [{ responsePublishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      skip,
    });
    return withPrivateCors(request, NextResponse.json({
      reports: reports.slice(0, take),
      nextOffset: reports.length > take ? skip + take : null,
    }));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withPrivateCors(request, auth);
    console.error("Feedback inbox read failed");
    return withPrivateCors(request, NextResponse.json({ error: "Não foi possível carregar seus relatos." }, { status: 500 }));
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 4096);
  if (tooLarge) return withPrivateCors(request, tooLarge);
  try {
    const { userId } = await requireFounderFeedback(request);
    const limited = checkRateLimit(request, "feedback_read_ack", 40, 60_000, userId);
    if (limited) return withPrivateCors(request, limited);
    const body = await request.json().catch(() => null);
    if (typeof body?.id !== "string" || !body.id || body.id.length > 128 ||
        !Number.isSafeInteger(body.version) || body.version <= 0) {
      return withPrivateCors(request, NextResponse.json({ error: "Atualização inválida." }, { status: 400 }));
    }

    // Reading an older revision must never clear a response published concurrently.
    await prisma.feedbackReport.updateMany({
      where: { userId, id: body.id, responseVersion: body.version, responseReadAt: null },
      data: { responseReadAt: new Date() },
    });
    return withPrivateCors(request, NextResponse.json({ success: true }));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withPrivateCors(request, auth);
    console.error("Feedback read acknowledgement failed");
    return withPrivateCors(request, NextResponse.json({ error: "Não foi possível registrar a leitura." }, { status: 500 }));
  }
}
