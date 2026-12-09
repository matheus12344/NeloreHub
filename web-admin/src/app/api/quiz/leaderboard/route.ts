import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withCors } from "@/lib/security/cors";
import { parsePagination } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function OPTIONS(request: Request) {
  return withCors(request, new NextResponse(null, { status: 204 }));
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { take: limit } = parsePagination(searchParams, 50, 100);

    const leaderboard = await prisma.$queryRaw<{
      rank: number; id: string; playerName: string; score: number;
      questionsAnswered: number; maxStreak: number; badge: string | null; createdAt: Date;
    }[]>`
      SELECT rank, id, "playerName", score, "questionsAnswered", "maxStreak", badge, "createdAt"
      FROM public.quiz_leaderboard
      ORDER BY rank
      LIMIT ${limit}
    `;

    const response = NextResponse.json({
      total: leaderboard.length,
      leaderboard,
    });

    response.headers.set("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");

    return withCors(request, response);
  } catch (error) {
    console.error("Erro ao carregar ranking do quiz:", error);
    return withCors(
      request,
      NextResponse.json({ error: "Falha ao carregar placar de líderes." }, { status: 500 })
    );
  }
}

