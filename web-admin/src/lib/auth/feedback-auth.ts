import { HttpAuthError, requireAppAccess } from "@/lib/auth/server-auth";
import { prisma } from "@/lib/prisma";

export async function requireFounderFeedback(request: Request) {
  const account = await requireAppAccess(request);
  if (account.planTier !== "founder") {
    throw new HttpAuthError("FORBIDDEN", "Canal exclusivo para sócios-fundadores.", 403);
  }
  const linked = await prisma.user.findUnique({
    where: { id: account.userId, authUserId: account.authUserId },
    select: { id: true },
  });
  if (!linked) {
    throw new HttpAuthError("FORBIDDEN", "Não foi possível confirmar o vínculo da conta.", 403);
  }
  return account;
}
