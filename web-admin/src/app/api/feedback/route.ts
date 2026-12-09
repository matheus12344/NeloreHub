import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import { requireFounderFeedback } from "@/lib/auth/feedback-auth";
import { checkMaxContentLength, checkRateLimit, parsePagination } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withPrivateCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

const ALLOWED_TYPES = new Set(["BUG", "FEEDBACK", "SUGGESTION"]);
const ALLOWED_STATUSES = new Set(["PENDING", "IN_REVIEW", "RESOLVED", "DECLINED"]);

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "feedback_list", 60, 60_000);
  if (rateLimited) return withPrivateCors(request, rateLimited);

  try {
    await requireAdminContext(request, "feedbacks");

    const { searchParams } = new URL(request.url);
    const countOnly = searchParams.get("countOnly") === "true";
    const statusParam = searchParams.get("status")?.trim();
    const typeParam = searchParams.get("type")?.trim();
    const { take, skip } = parsePagination(searchParams, 50, 100);

    // Pending count for real-time notification badge
    const pendingCount = await prisma.feedbackReport.count({
      where: { status: "PENDING" },
    });

    if (countOnly) {
      return withPrivateCors(request, NextResponse.json({ pendingCount }));
    }

    const where: Prisma.FeedbackReportWhereInput = {};
    if (statusParam && statusParam !== "Todos" && ALLOWED_STATUSES.has(statusParam)) {
      where.status = statusParam;
    }
    if (typeParam && typeParam !== "Todos" && ALLOWED_TYPES.has(typeParam)) {
      where.type = typeParam;
    }

    const [reports, total] = await Promise.all([
      prisma.feedbackReport.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              farmName: true,
              planTier: true,
            },
          },
        },
      }),
      prisma.feedbackReport.count({ where }),
    ]);

    return withPrivateCors(
      request,
      NextResponse.json({
        reports,
        total,
        pendingCount,
      })
    );
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withPrivateCors(request, authRes);
    console.error("API Error GET /api/feedback:", error);
    return withPrivateCors(
      request,
      NextResponse.json({ error: "Erro ao carregar feedbacks e reports." }, { status: 500 })
    );
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 64 * 1024);
  if (tooLarge) return withPrivateCors(request, tooLarge);

  const rateLimited = checkRateLimit(request, "feedback_submit", 20, 60_000);
  if (rateLimited) return withPrivateCors(request, rateLimited);

  try {
    const authCtx = await requireFounderFeedback(request);

    let body;
    try {
      body = await request.json();
    } catch {
      return withPrivateCors(
        request,
        NextResponse.json({ error: "JSON inválido." }, { status: 400 })
      );
    }

    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 180) : "";
    const description = typeof body?.description === "string" ? body.description.trim().slice(0, 4000) : "";
    const rawType = typeof body?.type === "string" ? body.type.trim().toUpperCase() : "BUG";
    const type = ALLOWED_TYPES.has(rawType) ? rawType : "BUG";
    const deviceInfo = typeof body?.deviceInfo === "string" ? body.deviceInfo.trim().slice(0, 500) : "";
    const screenshotUrl = typeof body?.screenshotUrl === "string" && /^https:\/\//i.test(body.screenshotUrl.trim())
      ? body.screenshotUrl.trim().slice(0, 500)
      : null;

    if (!title || !description) {
      return withPrivateCors(
        request,
        NextResponse.json(
          { error: "Título e descrição do reporte são obrigatórios." },
          { status: 400 }
        )
      );
    }

    const report = await prisma.feedbackReport.create({
      data: {
        userId: authCtx.userId,
        userName: authCtx.email.split("@")[0],
        userEmail: authCtx.email,
        type,
        title,
        description,
        deviceInfo: deviceInfo || null,
        screenshotUrl,
        status: "PENDING",
      },
    });

    await recordAuditLog({
      actorUserId: authCtx.userId,
      actorAuthId: authCtx.authUserId,
      action: "FEEDBACK_REPORT_SUBMITTED",
      resourceType: "feedback_report",
      resourceId: report.id,
      metadata: { type },
      request,
    });

    return withPrivateCors(
      request,
      NextResponse.json(
        {
          success: true,
          message: "Feedback recebido com sucesso! A equipe técnica do NeloreHub analisará.",
          id: report.id,
        },
        { status: 201 }
      )
    );
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withPrivateCors(request, authRes);
    console.error("API Error POST /api/feedback:", error);
    return withPrivateCors(
      request,
      NextResponse.json(
        { error: "Erro interno ao registrar feedback." },
        { status: 500 }
      )
    );
  }
}

export async function PATCH(request: Request) {
  const tooLarge = checkMaxContentLength(request, 16 * 1024);
  if (tooLarge) return withPrivateCors(request, tooLarge);

  const rateLimited = checkRateLimit(request, "feedback_update", 30, 60_000);
  if (rateLimited) return withPrivateCors(request, rateLimited);

  try {
    const adminCtx = await requireAdminContext(request, "feedbacks");

    let body;
    try {
      body = await request.json();
    } catch {
      return withPrivateCors(
        request,
        NextResponse.json({ error: "JSON inválido." }, { status: 400 })
      );
    }

    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return withPrivateCors(
        request,
        NextResponse.json({ error: "ID do report é obrigatório." }, { status: 400 })
      );
    }

    const report = await prisma.feedbackReport.findUnique({ where: { id } });
    if (!report) {
      return withPrivateCors(
        request,
        NextResponse.json({ error: "Report não encontrado." }, { status: 404 })
      );
    }

    const status = typeof body.status === "string" ? body.status.trim().toUpperCase() : undefined;
    if (body.status !== undefined && (!status || !ALLOWED_STATUSES.has(status))) {
      return withPrivateCors(request, NextResponse.json({ error: "Status inválido." }, { status: 400 }));
    }

    const adminNotes = typeof body.adminNotes === "string" ? body.adminNotes.trim().slice(0, 2000) : undefined;
    const responseText = typeof body.responseText === "string" ? body.responseText.trim() : undefined;
    if (body.responseText !== undefined && (!responseText || responseText.length > 2000)) {
      return withPrivateCors(request, NextResponse.json({ error: "Escreva uma resposta de até 2.000 caracteres." }, { status: 400 }));
    }
    if (responseText && !report.userId) {
      return withPrivateCors(request, NextResponse.json({ error: "Este relato não está vinculado a uma conta." }, { status: 409 }));
    }
    const publish = Boolean(responseText && (responseText !== report.responseText || (status && status !== report.status)));
    if (publish && body.expectedResponseVersion !== report.responseVersion) {
      return withPrivateCors(request, NextResponse.json({ error: "Já existe uma atualização mais recente. Atualize a lista antes de enviar." }, { status: 409 }));
    }
    if ((!status || status === report.status) && adminNotes === undefined && !publish) {
      return withPrivateCors(request, NextResponse.json({ success: true, report }));
    }

    const updated = await prisma.feedbackReport.update({
      where: { id, status: report.status, responseVersion: report.responseVersion },
      data: {
        status,
        adminNotes,
        ...(publish ? {
          responseText,
          responseVersion: { increment: 1 },
          responsePublishedAt: new Date(),
          responseReadAt: null,
        } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: publish ? "FEEDBACK_RESPONSE_PUBLISHED" : "FEEDBACK_REPORT_STATUS_UPDATED",
      resourceType: "feedback_report",
      resourceId: id,
      metadata: { previousStatus: report.status, newStatus: updated.status, responseVersion: updated.responseVersion },
      request,
    });

    return withPrivateCors(request, NextResponse.json({ success: true, report: updated }));
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withPrivateCors(request, authRes);
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return withPrivateCors(request, NextResponse.json({ error: "O relato mudou. Atualize a lista antes de salvar." }, { status: 409 }));
    }
    console.error("API Error PATCH /api/feedback:", error);
    return withPrivateCors(
      request,
      NextResponse.json({ error: "Erro ao atualizar status do report." }, { status: 500 })
    );
  }
}

