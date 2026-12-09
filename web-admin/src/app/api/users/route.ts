import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import {
  checkMaxContentLength,
  checkRateLimit,
  parsePagination,
} from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { effectivePlan, subscriptionGrantsAccess } from "@/lib/subscription-access";

const ALLOWED_PLANS = new Set(["free", "starter", "pro", "vip", "founder"]);
const ALLOWED_ROLES = new Set(["USER", "ADMIN"]);
const ALLOWED_STATUSES = new Set(["Ativo", "Cancelado", "Pendente"]);

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "users_list", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    await requireAdminContext(request, "users");

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("id")?.trim().slice(0, 128);
    const search = searchParams.get("search")?.trim().slice(0, 120) || "";
    const status = searchParams.get("status")?.trim().slice(0, 40) || "";
    const { take, skip } = parsePagination(searchParams, 1000, 5000);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (userId) where.id = userId;
    if (status && status !== "Todos") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { farmName: { contains: search, mode: "insensitive" } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      take,
      skip,
      select: {
        id: true,
        name: true,
        email: true,
        farmName: true,
        phone: true,
        whatsapp: true,
        role: true,
        planTier: true,
        status: true,
        createdAt: true,
        subscriptions: {
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            plan: true,
            status: true,
            currentPeriodEnd: true,
            accessRevokedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(users.map(user => {
      const planTier = effectivePlan(user.subscriptions, user.planTier);
      const current = user.subscriptions.find(sub => sub.plan === planTier && subscriptionGrantsAccess(sub)) || user.subscriptions[0];
      const expired = current?.currentPeriodEnd && current.currentPeriodEnd <= new Date() && ["ACTIVE","CANCELED"].includes(current.status);
      return {...user,planTier,subscriptions:current ? [{...current,status:expired ? "EXPIRED" : current.status}] : []};
    }));
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error GET /api/users:", error);
    return NextResponse.json(
      { error: "Erro ao buscar usuários" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 32 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "users_write", 20, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "users");

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    const name = typeof body?.name === "string" ? body.name.trim().slice(0, 160) : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 180) : "";

    if (!name || !email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Nome e e-mail válidos são obrigatórios." },
        { status: 400 }
      );
    }

    if ("password" in (body || {})) {
      return NextResponse.json(
        { error: "Senhas não são armazenadas na tabela de perfil. Utilize o fluxo oficial do Supabase Auth." },
        { status: 400 }
      );
    }

    const planTier = typeof body.planTier === "string" ? body.planTier.trim().toLowerCase() : "free";
    if (!ALLOWED_PLANS.has(planTier)) {
      return NextResponse.json({ error: "Plano inválido." }, { status: 400 });
    }

    const role = typeof body.role === "string" ? body.role.trim().toUpperCase() : "USER";
    if (!ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ error: "Papel de acesso inválido." }, { status: 400 });
    }

    const status = typeof body.status === "string" ? body.status.trim() : "Ativo";
    if (!ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        farmName: body.farmName?.trim()?.slice(0, 180) || null,
        phone: body.phone?.trim()?.slice(0, 40) || null,
        whatsapp: body.whatsapp?.trim()?.slice(0, 40) || null,
        role,
        planTier,
        status,
      },
      select: {
        id: true,
        name: true,
        email: true,
        farmName: true,
        phone: true,
        whatsapp: true,
        role: true,
        planTier: true,
        status: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "USER_CREATED_BY_ADMIN",
      resourceType: "user",
      resourceId: newUser.id,
      metadata: { email, planTier, role },
      request,
    });

    return NextResponse.json(newUser, { status: 201 });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error POST /api/users:", error);
    return NextResponse.json(
      { error: "Erro ao criar usuário" },
      { status: 500 }
    );
  }
}
