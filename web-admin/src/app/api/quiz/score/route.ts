import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withCors } from "@/lib/security/cors";
import { handleAuthError, requireAppAccess } from "@/lib/auth/server-auth";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function OPTIONS(request: Request) {
  return withCors(request, new NextResponse(null, { status: 204 }));
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 4096);
  if (tooLarge) return withCors(request, tooLarge);
  const rateLimitResponse = checkRateLimit(request, "quiz_score", 30, 60_000);
  if (rateLimitResponse) {
    return withCors(request, rateLimitResponse);
  }

  try {
    const authContext = await requireAppAccess(request);
    const body = await request.json().catch(() => null);
    if (!body) return withCors(request, NextResponse.json({ error: "Dados da partida inválidos." }, { status: 400 }));

    const { score, questionsAnswered = 0, maxStreak = 0 } = body;

    if (!Number.isInteger(score) || score < 0 || score > 500_000) {
      return withCors(
        request,
        NextResponse.json({ error: "Pontuação inválida." }, { status: 400 })
      );
    }

    if (!Number.isInteger(questionsAnswered) || questionsAnswered < 0 || questionsAnswered > 1_000) {
      return withCors(
        request,
        NextResponse.json({ error: "Número de perguntas respondidas inválido." }, { status: 400 })
      );
    }

    if (!Number.isInteger(maxStreak) || maxStreak < 0 || maxStreak > 1_000) {
      return withCors(
        request,
        NextResponse.json({ error: "Sequência máxima inválida." }, { status: 400 })
      );
    }

    let rawName = typeof body.playerName === "string" ? body.playerName.trim() : "";
    if (!rawName && authContext?.email) {
      rawName = authContext.email.split("@")[0];
    }
    if (!rawName) {
      rawName = "Criador Anônimo";
    }

    // Sanitize player name (alphanumeric, spaces, accents, length max 30)
    const sanitizedName = rawName.slice(0, 30).replace(/[^a-zA-Z0-9À-ÿ\s\-_]/g, "").trim() || "Criador";

    const { saved, best } = await prisma.$transaction(async tx => {
      const saved = await tx.quizScore.create({
        data: {
          userId: authContext.userId,
          playerName: sanitizedName,
          score,
          questionsAnswered,
          maxStreak,
        },
      });
      const [best] = await tx.$queryRaw<{ id: string; rank: number; playerName: string; score: number; createdAt: Date }[]>`
        SELECT id, rank, "playerName", score, "createdAt"
        FROM public.quiz_leaderboard
        WHERE "userId" = ${authContext.userId}
      `;
      return { saved, best };
    });

    return withCors(
      request,
      NextResponse.json({
        success: true,
        scoreId: best?.id ?? saved.id,
        playerName: best?.playerName ?? saved.playerName,
        score: best?.score ?? saved.score,
        rank: best?.rank ?? null,
        result: !best ? "hidden" : best.id === saved.id ? "new_record" : "personal_best_kept",
        createdAt: best?.createdAt ?? saved.createdAt,
      })
    );
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("Erro ao registrar pontuação do quiz:", error);
    return withCors(
      request,
      NextResponse.json({ error: "Falha ao registrar pontuação do quiz." }, { status: 500 })
    );
  }
}

