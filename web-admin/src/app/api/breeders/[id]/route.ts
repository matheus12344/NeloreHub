import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireAppAccess,
  handleAuthError,
  requireAdminContext,
} from "@/lib/auth/server-auth";
import { formatAndFilterAnimal } from "@/lib/security/sanitize";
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
  const rateLimited = checkRateLimit(request, "breeders_detail", 120, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const params = await props.params;
    const id = params.id?.trim();

    if (!id || id.length > 120) {
      return withCors(
        request,
        NextResponse.json(
          { error: "Identificador do criador não informado" },
          { status: 400 }
        )
      );
    }

    const authCtx = await requireAppAccess(request);
    const isAdmin = Boolean(authCtx?.isAdmin);
    const canViewPremium = Boolean(authCtx?.canViewPremium || isAdmin);

    const breeder = await prisma.breeder.findUnique({
      where: { id },
      include: {
        animals: {
          take: 100,
          include: {
            measurements: true,
            images: { orderBy: { sortOrder: "asc" } },
            awards: { orderBy: { sortOrder: "asc" } },
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { animals: true },
        },
      },
    });

    if (!breeder) {
      return withCors(
        request,
        NextResponse.json(
          { error: "Criador não encontrado" },
          { status: 404 }
        )
      );
    }

    let specialtiesArr: string[] = [];
    try {
      specialtiesArr = JSON.parse(breeder.specialties || "[]");
    } catch {
      specialtiesArr = [];
    }

    const filteredAnimals = breeder.animals.map((a) =>
      formatAndFilterAnimal(a, { canViewPremium, isAdmin })
    );

    return withCors(
      request,
      NextResponse.json({
        ...breeder,
        phone: canViewPremium ? breeder.phone : "",
        whatsapp: canViewPremium ? breeder.whatsapp : "",
        animals: filteredAnimals,
        specialties: specialtiesArr,
        totalAnimals: breeder._count.animals,
      })
    );
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("API Error GET /api/breeders/[id]:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao buscar detalhes do criador" },
        { status: 500 }
      )
    );
  }
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const tooLarge = checkMaxContentLength(request, 128 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "breeders_write", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "breeders");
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

    const existing = await prisma.breeder.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Criador não encontrado para atualização" },
        { status: 404 }
      );
    }

    const updated = await prisma.breeder.update({
      where: { id },
      data: {
        name: body.name !== undefined ? String(body.name).trim().slice(0, 180) : existing.name,
        owner: body.owner !== undefined ? (body.owner?.trim()?.slice(0, 180) || null) : existing.owner,
        location: body.location !== undefined ? (body.location?.trim()?.slice(0, 180) || null) : existing.location,
        city: body.city !== undefined ? (body.city?.trim()?.slice(0, 120) || null) : existing.city,
        uf: body.uf !== undefined ? (body.uf?.trim()?.slice(0, 10) || null) : existing.uf,
        logo: body.logo !== undefined ? String(body.logo).trim().slice(0, 1024) : existing.logo,
        coverImage: body.coverImage !== undefined ? String(body.coverImage).trim().slice(0, 1024) : existing.coverImage,
        description: body.description !== undefined ? String(body.description).trim().slice(0, 2000) : existing.description,
        establishedYear: body.establishedYear !== undefined ? (body.establishedYear ? Number(body.establishedYear) : null) : existing.establishedYear,
        verified: body.verified !== undefined ? Boolean(body.verified) : existing.verified,
        rating: body.rating !== undefined ? Number(body.rating) : existing.rating,
        phone: body.phone !== undefined ? String(body.phone).trim().slice(0, 40) : existing.phone,
        whatsapp: body.whatsapp !== undefined ? String(body.whatsapp).trim().slice(0, 40) : existing.whatsapp,
        instagram: body.instagram !== undefined ? String(body.instagram).trim().slice(0, 120) : existing.instagram,
        specialties: body.specialties !== undefined ? JSON.stringify(body.specialties) : existing.specialties,
      },
    });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "BREEDER_UPDATED",
      resourceType: "breeder",
      resourceId: id,
      request,
    });

    return NextResponse.json(updated);
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error PUT /api/breeders/[id]:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar dados do criador" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const rateLimited = checkRateLimit(request, "breeders_delete", 20, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "breeders");
    const params = await props.params;
    const id = params.id?.trim();

    if (!id) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }

    await prisma.breeder.delete({ where: { id } });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "BREEDER_DELETED",
      resourceType: "breeder",
      resourceId: id,
      request,
    });

    return NextResponse.json({ success: true, message: "Criador excluído com sucesso." });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error DELETE /api/breeders/[id]:", error);
    return NextResponse.json(
      { error: "Erro ao excluir criador" },
      { status: 500 }
    );
  }
}
