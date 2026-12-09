import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleAuthError, requireAdminContext, requireAppAccess } from "@/lib/auth/server-auth";
import {
  checkMaxContentLength,
  checkRateLimit,
  parsePagination,
} from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withPrivateCors as withCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "auctions_list", 120, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    await requireAppAccess(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim().slice(0, 40);
    const { take, skip } = parsePagination(searchParams, 100, 200);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (status) {
      where.status = status;
    }

    const auctions = await prisma.auction.findMany({
      where,
      take,
      skip,
      orderBy: { createdAt: "desc" },
    });

    return withCors(request, NextResponse.json(auctions));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("API Error GET /api/auctions:", error);
    return withCors(
      request,
      NextResponse.json({ error: "Erro ao buscar leilões" }, { status: 500 })
    );
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 64 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "auctions_write", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "auctions");

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    if (
      !body?.title ||
      typeof body.title !== "string" ||
      !body.title.trim() ||
      !body?.date ||
      typeof body.date !== "string" ||
      !body.date.trim()
    ) {
      return NextResponse.json(
        { error: "Título e data são campos obrigatórios para o leilão." },
        { status: 400 }
      );
    }

    const newAuction = await prisma.auction.create({
      data: {
        title: body.title.trim().slice(0, 200),
        date: body.date.trim().slice(0, 40),
        time: body.time?.trim()?.slice(0, 20) || "20:00",
        organizer: body.organizer?.trim()?.slice(0, 180) || "NeloreHub Leilões",
        transmission: body.transmission?.trim()?.slice(0, 180) || "Canal do Criador / Remate Web",
        bannerUrl: body.bannerUrl?.trim()?.slice(0, 1024) || "",
        lotsCount: body.lotsCount ? Math.max(0, Number(body.lotsCount)) : 0,
        badge: body.badge?.trim()?.slice(0, 40) || "AO VIVO",
        status: body.status?.trim()?.slice(0, 40) || "agendado",
      },
    });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "AUCTION_CREATED",
      resourceType: "auction",
      resourceId: newAuction.id,
      metadata: { title: newAuction.title },
      request,
    });

    return NextResponse.json(newAuction, { status: 201 });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error POST /api/auctions:", error);
    return NextResponse.json({ error: "Erro ao criar leilão" }, { status: 500 });
  }
}
