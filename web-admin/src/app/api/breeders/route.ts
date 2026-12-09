import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireAppAccess,
  handleAuthError,
  requireAdminContext,
} from "@/lib/auth/server-auth";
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
  const rateLimited = checkRateLimit(request, "breeders_list", 120, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim().slice(0, 120) || "";
    const { take, skip } = parsePagination(searchParams, 500, 2000);

    const authCtx = await requireAppAccess(request);
    const canViewPremium = Boolean(authCtx?.canViewPremium || authCtx?.isAdmin);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { owner: { contains: search, mode: "insensitive" } },
        { location: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
      ];
    }

    const breeders = await prisma.breeder.findMany({
      where,
      take,
      skip,
      include: {
        _count: {
          select: { animals: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const formatted = breeders.map((b) => {
      let specialtiesArr: string[] = [];
      try {
        specialtiesArr = JSON.parse(b.specialties || "[]");
      } catch {
        specialtiesArr = [];
      }
      return {
        ...b,
        phone: canViewPremium ? b.phone : "",
        whatsapp: canViewPremium ? b.whatsapp : "",
        specialties: specialtiesArr,
        totalAnimals: b._count.animals,
      };
    });

    return withCors(request, NextResponse.json(formatted));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("API Error GET /api/breeders:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao buscar criadores no banco de dados" },
        { status: 500 }
      )
    );
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 128 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "breeders_write", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "breeders");

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    if (!body?.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { error: "O campo 'name' (Nome do criatório/fazenda) é obrigatório." },
        { status: 400 }
      );
    }

    const newBreeder = await prisma.breeder.create({
      data: {
        name: body.name.trim().slice(0, 180),
        owner: body.owner?.trim()?.slice(0, 180) || null,
        location: body.location?.trim()?.slice(0, 180) || null,
        city: body.city?.trim()?.slice(0, 120) || null,
        uf: body.uf?.trim()?.slice(0, 10) || null,
        logo: body.logo?.trim()?.slice(0, 1024) || "",
        coverImage: body.coverImage?.trim()?.slice(0, 1024) || "",
        description: body.description?.trim()?.slice(0, 2000) || "",
        establishedYear: body.establishedYear ? Number(body.establishedYear) : null,
        verified: Boolean(body.verified),
        rating: body.rating ? Number(body.rating) : 5.0,
        phone: body.phone?.trim()?.slice(0, 40) || "",
        whatsapp: body.whatsapp?.trim()?.slice(0, 40) || "",
        instagram: body.instagram?.trim()?.slice(0, 120) || "",
        specialties: JSON.stringify(Array.isArray(body.specialties) ? body.specialties.slice(0, 20) : []),
      },
    });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "BREEDER_CREATED",
      resourceType: "breeder",
      resourceId: newBreeder.id,
      metadata: { name: newBreeder.name },
      request,
    });

    return NextResponse.json(newBreeder, { status: 201 });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error POST /api/breeders:", error);
    return NextResponse.json(
      { error: "Erro ao criar novo criador no banco de dados" },
      { status: 500 }
    );
  }
}
