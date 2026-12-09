import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleAuthError, requireAuthContext } from "@/lib/auth/server-auth";
import { formatAndFilterAnimal } from "@/lib/security/sanitize";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "favorites_read", 60, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const ctx = await requireAuthContext(request);
    const { searchParams } = new URL(request.url);
    const requestedUserId = searchParams.get("userId")?.trim();

    if (requestedUserId && requestedUserId !== ctx.userId && !ctx.isAdmin) {
      await recordAuditLog({
        actorUserId: ctx.userId,
        actorAuthId: ctx.authUserId,
        action: "FAVORITES_IDOR_DENIED",
        resourceType: "favorites",
        resourceId: requestedUserId,
        outcome: "DENIED",
        request,
      });
      return withCors(
        request,
        NextResponse.json(
          { error: "Acesso negado a favoritos de outro usuário.", code: "FORBIDDEN" },
          { status: 403 }
        )
      );
    }

    const targetUserId = ctx.isAdmin && requestedUserId ? requestedUserId : ctx.userId;

    const collections = await prisma.favoriteCollection.findMany({
      where: { userId: targetUserId },
      take: 100,
      include: {
        items: {
          take: 200,
          include: {
            animal: {
              include: {
                measurements: true,
                images: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const favorites = await prisma.favoriteAnimal.findMany({
      where: { userId: targetUserId },
      take: 200,
      include: {
        animal: {
          include: {
            measurements: true,
            images: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const sanitizedCollections = collections.map((col) => ({
      ...col,
      items: col.items.map((item) => ({
        ...item,
        animal: formatAndFilterAnimal(item.animal, {
          canViewPremium: ctx.canViewPremium,
          isAdmin: ctx.isAdmin,
        }),
      })),
    }));

    return withCors(
      request,
      NextResponse.json({
        collections: sanitizedCollections,
        favorites: favorites.map((f) =>
          formatAndFilterAnimal(f.animal, {
            canViewPremium: ctx.canViewPremium,
            isAdmin: ctx.isAdmin,
          })
        ),
      })
    );
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withCors(request, authRes);
    console.error("API Error GET /api/favorites:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao buscar favoritos" },
        { status: 500 }
      )
    );
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 32 * 1024);
  if (tooLarge) return withCors(request, tooLarge);

  const rateLimited = checkRateLimit(request, "favorites_write", 60, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const ctx = await requireAuthContext(request);

    let body;
    try {
      body = await request.json();
    } catch {
      return withCors(
        request,
        NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 })
      );
    }

    const { action, userId: clientUserId, animalId, collectionId, collectionName, description, color, icon } =
      body || {};

    if (clientUserId && clientUserId !== ctx.userId && !ctx.isAdmin) {
      await recordAuditLog({
        actorUserId: ctx.userId,
        actorAuthId: ctx.authUserId,
        action: "FAVORITES_IDOR_DENIED",
        resourceType: "favorites",
        resourceId: String(clientUserId),
        outcome: "DENIED",
        request,
      });
      return withCors(
        request,
        NextResponse.json(
          { error: "Não é permitido alterar favoritos de outra conta.", code: "FORBIDDEN" },
          { status: 403 }
        )
      );
    }

    if (!ctx.isAdmin && ctx.planTier === "free") {
      return withCors(
        request,
        NextResponse.json(
          {
            error: "Favoritos e pastas personalizadas exigem assinatura Starter, PRO ou VIP.",
            code: "PLAN_REQUIRED",
          },
          { status: 403 }
        )
      );
    }

    const userId = ctx.userId;

    if (action === "create_collection") {
      const cleanName = typeof collectionName === "string" ? collectionName.trim().slice(0, 100) : "";
      if (!cleanName) {
        return withCors(
          request,
          NextResponse.json({ error: "collectionName é obrigatório." }, { status: 400 })
        );
      }
      const newCol = await prisma.favoriteCollection.create({
        data: {
          userId,
          name: cleanName,
          description: typeof description === "string" ? description.trim().slice(0, 300) || null : null,
          color: typeof color === "string" && /^#[0-9A-Fa-f]{6}$/.test(color) ? color : "#C9A25E",
          icon: typeof icon === "string" ? icon.trim().slice(0, 40) : "folder",
        },
      });
      return withCors(request, NextResponse.json(newCol, { status: 201 }));
    }

    if (action === "toggle_favorite") {
      const cleanAnimalId = typeof animalId === "string" ? animalId.trim().slice(0, 100) : "";
      if (!cleanAnimalId) {
        return withCors(
          request,
          NextResponse.json({ error: "animalId é obrigatório." }, { status: 400 })
        );
      }

      const existing = await prisma.favoriteAnimal.findUnique({
        where: {
          userId_animalId: { userId, animalId: cleanAnimalId },
        },
      });

      if (existing) {
        await prisma.favoriteAnimal.delete({
          where: {
            userId_animalId: { userId, animalId: cleanAnimalId },
          },
        });
        return withCors(
          request,
          NextResponse.json({ favorited: false, message: "Removido dos favoritos" })
        );
      }

      await prisma.favoriteAnimal.create({
        data: { userId, animalId: cleanAnimalId },
      });
      return withCors(
        request,
        NextResponse.json({ favorited: true, message: "Adicionado aos favoritos" })
      );
    }

    if (action === "add_to_collection") {
      const cleanCollectionId = typeof collectionId === "string" ? collectionId.trim().slice(0, 100) : "";
      const cleanAnimalId = typeof animalId === "string" ? animalId.trim().slice(0, 100) : "";
      if (!cleanCollectionId || !cleanAnimalId) {
        return withCors(
          request,
          NextResponse.json({ error: "collectionId e animalId são obrigatórios." }, { status: 400 })
        );
      }

      const ownedCollection = await prisma.favoriteCollection.findFirst({
        where: {
          id: cleanCollectionId,
          userId,
        },
        select: { id: true },
      });

      if (!ownedCollection) {
        await recordAuditLog({
          actorUserId: ctx.userId,
          actorAuthId: ctx.authUserId,
          action: "COLLECTION_IDOR_DENIED",
          resourceType: "favorite_collection",
          resourceId: cleanCollectionId,
          outcome: "DENIED",
          request,
        });
        return withCors(
          request,
          NextResponse.json(
            { error: "Pasta não encontrada ou sem permissão de acesso.", code: "FORBIDDEN" },
            { status: 403 }
          )
        );
      }

      const item = await prisma.favoriteCollectionItem.upsert({
        where: {
          collectionId_animalId: { collectionId: cleanCollectionId, animalId: cleanAnimalId },
        },
        create: { collectionId: cleanCollectionId, animalId: cleanAnimalId },
        update: {},
      });
      return withCors(request, NextResponse.json(item, { status: 201 }));
    }

    return withCors(
      request,
      NextResponse.json({ error: "Ação não reconhecida." }, { status: 400 })
    );
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return withCors(request, authRes);
    console.error("API Error POST /api/favorites:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao processar favoritos" },
        { status: 500 }
      )
    );
  }
}
