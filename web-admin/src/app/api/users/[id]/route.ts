import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleAuthError, isConfiguredAdminIdentity, requireAdminContext } from "@/lib/auth/server-auth";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { createClient } from "@supabase/supabase-js";

const ALLOWED_PLANS = new Set(["free", "starter", "pro", "vip", "founder"]);
const ALLOWED_ROLES = new Set(["USER", "ADMIN"]);
const ALLOWED_STATUSES = new Set(["Ativo", "Cancelado", "Pendente", "Bloqueado"]);

class UserDeletionConflict extends Error {}

type RouteParams = {
  params: Promise<{ id: string }> | { id: string };
};

export async function DELETE(request: Request, { params }: RouteParams) {
  const rateLimited = checkRateLimit(request, "user_delete", 15, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const admin = await requireAdminContext(request, "users");
    const { id } = await params;
    if (!id || id.length > 128) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const [target] = await tx.$queryRaw<{
        id: string; email: string; authUserId: string | null; role: string;
      }[]>`SELECT id, email, "authUserId", role FROM public."User" WHERE id = ${id} FOR UPDATE`;
      if (!target) return false;

      const identities = await tx.$queryRaw<{
        id: string; email: string | null; metadata: Record<string, unknown> | null;
      }[]>`SELECT id::text, email, raw_app_meta_data AS metadata FROM auth.users
        WHERE id::text = ${target.authUserId}
           OR (${target.authUserId}::text IS NULL AND lower(email) = ${target.email.toLowerCase()})
        FOR UPDATE`;
      if (identities.length > 1) throw new UserDeletionConflict("Há mais de um login associado a esse e-mail. Revise o vínculo antes de excluir.");
      const [identity] = identities;
      if (!target.authUserId && identity && await tx.user.findUnique({ where: { authUserId: identity.id }, select: { id: true } })) {
        throw new UserDeletionConflict("O login está vinculado a outro cadastro. Revise o vínculo antes de excluir.");
      }

      const authId = identity?.id || target.authUserId || "";
      if (id === admin.userId || authId === admin.authUserId || isConfiguredAdminIdentity({
        authUserId: authId, email: target.email, dbRole: target.role, appMetadata: identity?.metadata || undefined,
      }) || (identity?.email && isConfiguredAdminIdentity({ authUserId: authId, email: identity.email }))) {
        throw new UserDeletionConflict("Contas administrativas não podem ser excluídas por aqui.");
      }

      const hasEduzzContract = await tx.subscription.count({
        where: { userId: id, provider: "eduzz", OR: [{ providerSubscriptionId: { not: null } }, { lastPaymentAt: { not: null } }] },
      });
      if (hasEduzzContract) {
        throw new UserDeletionConflict("Este usuário tem um contrato vinculado à Eduzz. O registro foi preservado para manter o histórico da assinatura.");
      }

      if (identity) await tx.$executeRaw`DELETE FROM auth.users WHERE id = ${identity.id}::uuid`;
      await tx.feedbackReport.updateMany({ where: { userId: id }, data: { userName: null, userEmail: null } });
      await tx.quizScore.updateMany({ where: { userId: id }, data: { playerName: "Usuário removido" } });
      await tx.user.delete({ where: { id } });
      await tx.auditLog.create({ data: {
        actorUserId: admin.userId, actorAuthId: admin.authUserId,
        action: "USER_DELETED_BY_ADMIN", resourceType: "user", resourceId: id,
      } });
      return true;
    });

    if (!deleted) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    if (error instanceof UserDeletionConflict) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Falha na exclusão administrativa:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Não foi possível excluir o usuário. Tente novamente." }, { status: 500 });
  }
}

export async function GET(request: Request, { params }: RouteParams) {
  const rateLimited = checkRateLimit(request, "user_get", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    await requireAdminContext(request, "users");
    const { id } = await Promise.resolve(params);

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Identificador de usuário inválido." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        authUserId: true,
        name: true,
        email: true,
        farmName: true,
        phone: true,
        whatsapp: true,
        role: true,
        planTier: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            provider: true,
            plan: true,
            status: true,
            currentPeriodEnd: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error GET /api/users/[id]:", error);
    return NextResponse.json({ error: "Erro ao buscar detalhes do usuário" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const tooLarge = checkMaxContentLength(request, 32 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "user_patch", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "users");
    const { id } = await Promise.resolve(params);

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Identificador de usuário inválido." }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: {
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    // Validações
    let newName: string | undefined;
    if (body.name !== undefined) {
      newName = String(body.name).trim().slice(0, 160);
      if (!newName) {
        return NextResponse.json({ error: "O nome não pode ser vazio." }, { status: 400 });
      }
    }

    let newEmail: string | undefined;
    if (body.email !== undefined) {
      newEmail = String(body.email).trim().toLowerCase().slice(0, 180);
      if (!newEmail || !newEmail.includes("@") || !newEmail.includes(".")) {
        return NextResponse.json({ error: "E-mail inválido." }, { status: 400 });
      }

      if (newEmail !== targetUser.email.toLowerCase()) {
        const conflict = await prisma.user.findFirst({
          where: { email: newEmail, NOT: { id: targetUser.id } },
        });
        if (conflict) {
          return NextResponse.json({ error: "Este e-mail já pertence a outro usuário." }, { status: 409 });
        }
      }
    }

    let newPlanTier: string | undefined;
    if (body.planTier !== undefined) {
      newPlanTier = String(body.planTier).trim().toLowerCase();
      if (!ALLOWED_PLANS.has(newPlanTier)) {
        return NextResponse.json({ error: "Plano selecionado inválido." }, { status: 400 });
      }
    }

    let newRole: string | undefined;
    if (body.role !== undefined) {
      newRole = String(body.role).trim().toUpperCase();
      if (!ALLOWED_ROLES.has(newRole)) {
        return NextResponse.json({ error: "Papel de acesso inválido." }, { status: 400 });
      }

      // Trava de segurança: impede o admin de rebaixar a si próprio
      if (targetUser.id === adminCtx.userId && newRole !== "ADMIN") {
        return NextResponse.json(
          { error: "Ação bloqueada: você não pode remover seu próprio privilégio de administrador." },
          { status: 400 }
        );
      }
    }

    let newStatus: string | undefined;
    if (body.status !== undefined) {
      newStatus = String(body.status).trim();
      if (!ALLOWED_STATUSES.has(newStatus)) {
        return NextResponse.json({ error: "Status inválido." }, { status: 400 });
      }
    }

    const farmName = body.farmName !== undefined ? (body.farmName ? String(body.farmName).trim().slice(0, 180) : null) : undefined;
    const phone = body.phone !== undefined ? (body.phone ? String(body.phone).trim().slice(0, 40) : null) : undefined;
    const whatsapp = body.whatsapp !== undefined ? (body.whatsapp ? String(body.whatsapp).trim().slice(0, 40) : null) : undefined;

    // 1. Atualiza dados do usuário no Prisma
    const updatedUser = await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        name: newName,
        email: newEmail,
        farmName,
        phone,
        whatsapp,
        role: newRole,
        planTier: newPlanTier,
        status: newStatus,
      },
      select: {
        id: true,
        authUserId: true,
        name: true,
        email: true,
        farmName: true,
        phone: true,
        whatsapp: true,
        role: true,
        planTier: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // 2. Se o e-mail foi alterado, sincroniza na auth.users do Supabase
    if (newEmail && newEmail !== targetUser.email.toLowerCase()) {
      await prisma.$executeRaw`
        UPDATE auth.users
        SET email = ${newEmail}
        WHERE lower(email) = ${targetUser.email.toLowerCase()}
      `;
    }

    // 3. Atualização direta de Senha (se fornecida pelo admin)
    if (typeof body.newPassword === "string" && body.newPassword.trim().length > 0) {
      const cleanPassword = body.newPassword.trim();
      if (cleanPassword.length < 6) {
        return NextResponse.json({ error: "A nova senha deve ter no mínimo 6 caracteres." }, { status: 400 });
      }

      const activeEmail = (newEmail || targetUser.email).toLowerCase();
      await prisma.$executeRaw`
        UPDATE auth.users
        SET encrypted_password = extensions.crypt(${cleanPassword}, extensions.gen_salt('bf')),
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_user_meta_data = raw_user_meta_data || '{"password_reset_required": false}'::jsonb
        WHERE lower(email) = ${activeEmail}
      `;

      await recordAuditLog({
        actorUserId: adminCtx.userId,
        actorAuthId: adminCtx.authUserId,
        action: "USER_PASSWORD_CHANGED_BY_ADMIN",
        resourceType: "user",
        resourceId: targetUser.id,
        metadata: { email: activeEmail },
        request,
      });
    }

    // 4. Disparo de e-mail de recuperação de senha (se solicitado)
    if (body.sendResetEmail === true) {
      const activeEmail = (newEmail || targetUser.email).toLowerCase();
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ahffszodoxouupmljatx.supabase.co";
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_bnlbcxZQXOQ-YHt79LsgTg_JS5MUroH";
      const supabase = createClient(supabaseUrl, supabaseKey);

      await supabase.auth.resetPasswordForEmail(activeEmail);

      await recordAuditLog({
        actorUserId: adminCtx.userId,
        actorAuthId: adminCtx.authUserId,
        action: "USER_PASSWORD_RESET_LINK_SENT_BY_ADMIN",
        resourceType: "user",
        resourceId: targetUser.id,
        metadata: { email: activeEmail },
        request,
      });
    }

    // 5. Gestão de Vigência da Assinatura / Subscription
    let currentPeriodEndVal: Date | null | undefined = undefined;
    if (body.subscriptionPeriodEnd !== undefined) {
      currentPeriodEndVal = body.subscriptionPeriodEnd ? new Date(body.subscriptionPeriodEnd) : null;
    }

    if (currentPeriodEndVal !== undefined || newPlanTier !== undefined || newStatus !== undefined) {
      const latestSub = targetUser.subscriptions[0];
      const planToSet = newPlanTier || targetUser.planTier;
      const statusToSet = (newStatus || targetUser.status) === "Ativo" ? "ACTIVE" : (newStatus || targetUser.status).toUpperCase();

      if (latestSub) {
        await prisma.subscription.update({
          where: { id: latestSub.id },
          data: {
            plan: planToSet,
            status: statusToSet,
            currentPeriodEnd: currentPeriodEndVal !== undefined ? currentPeriodEndVal : undefined,
          },
        });
      } else if (planToSet !== "free" || currentPeriodEndVal) {
        const newSubId = "sub_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        await prisma.subscription.create({
          data: {
            id: newSubId,
            userId: targetUser.id,
            provider: "manual_admin",
            plan: planToSet,
            status: statusToSet,
            currentPeriodEnd: currentPeriodEndVal ?? null,
          },
        });
      }
    }

    // 6. Auditoria geral da modificação
    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "USER_UPDATED_BY_ADMIN",
      resourceType: "user",
      resourceId: targetUser.id,
      metadata: {
        previous: {
          name: targetUser.name,
          email: targetUser.email,
          planTier: targetUser.planTier,
          status: targetUser.status,
          role: targetUser.role,
        },
        updated: {
          name: updatedUser.name,
          email: updatedUser.email,
          planTier: updatedUser.planTier,
          status: updatedUser.status,
          role: updatedUser.role,
        },
      },
      request,
    });

    // Recupera usuário atualizado com sua assinatura mais recente
    const resultUser = await prisma.user.findUnique({
      where: { id: targetUser.id },
      include: {
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            provider: true,
            plan: true,
            status: true,
            currentPeriodEnd: true,
          },
        },
      },
    });

    return NextResponse.json(resultUser);
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error PATCH /api/users/[id]:", error);
    return NextResponse.json({ error: "Erro ao atualizar dados do usuário" }, { status: 500 });
  }
}

