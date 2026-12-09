import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleAuthError, requireAdminContext, requireAppAccess } from "@/lib/auth/server-auth";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withPrivateCors as withCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const rateLimited = checkRateLimit(request, "auctions_detail", 120, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    await requireAppAccess(request);
    const params = await props.params;
    const id = params.id?.trim();
    if (!id) {
      return withCors(
        request,
        NextResponse.json({ error: "Identificador inválido" }, { status: 400 })
      );
    }

    const auction = await prisma.auction.findUnique({ where: { id } });
    if (!auction) {
      return withCors(
        request,
        NextResponse.json({ error: "Leilão não encontrado" }, { status: 404 })
      );
    }

    return withCors(request, NextResponse.json(auction));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("API Error GET /api/auctions/[id]:", error);
    return withCors(
      request,
      NextResponse.json({ error: "Erro ao buscar leilão" }, { status: 500 })
    );
  }
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const tooLarge = checkMaxContentLength(request, 64 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "auctions_write", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "auctions");
    const params = await props.params;
    const id = params.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    const updated = await prisma.auction.update({
      where: { id },
      data: {
        title: body.title !== undefined ? String(body.title).trim().slice(0, 200) : undefined,
        date: body.date !== undefined ? String(body.date).trim().slice(0, 40) : undefined,
        time: body.time !== undefined ? String(body.time).trim().slice(0, 20) : undefined,
        organizer: body.organizer !== undefined ? String(body.organizer).trim().slice(0, 180) : undefined,
        transmission: body.transmission !== undefined ? String(body.transmission).trim().slice(0, 180) : undefined,
        bannerUrl: body.bannerUrl !== undefined ? String(body.bannerUrl).trim().slice(0, 1024) : undefined,
        lotsCount: body.lotsCount !== undefined ? Math.max(0, Number(body.lotsCount)) : undefined,
        badge: body.badge !== undefined ? String(body.badge).trim().slice(0, 40) : undefined,
        status: body.status !== undefined ? String(body.status).trim().slice(0, 40) : undefined,
      },
    });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "AUCTION_UPDATED",
      resourceType: "auction",
      resourceId: id,
      request,
    });

    return NextResponse.json(updated);
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error PUT /api/auctions/[id]:", error);
    return NextResponse.json({ error: "Erro ao atualizar leilão" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const rateLimited = checkRateLimit(request, "auctions_delete", 20, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "auctions");
    const params = await props.params;
    const id = params.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }

    await prisma.auction.delete({ where: { id } });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "AUCTION_DELETED",
      resourceType: "auction",
      resourceId: id,
      request,
    });

    return NextResponse.json({ success: true, message: "Leilão excluído com sucesso." });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error DELETE /api/auctions/[id]:", error);
    return NextResponse.json({ error: "Erro ao excluir leilão" }, { status: 500 });
  }
}
