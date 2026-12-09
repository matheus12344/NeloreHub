import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { DELETE } from "@/app/api/users/[id]/route";
import { HttpAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import { searchAdminRecords } from "@/lib/admin-search";
import { loadDashboardStats } from "@/lib/dashboard-data";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/auth/server-auth", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/auth/server-auth")>(),
  requireAdminContext: vi.fn(),
}));

config({ path: ".env.local", quiet: true });
config({ quiet: true });

describe.skipIf(process.env.NELOREHUB_ADMIN_DB_TEST !== "1")("Admin records on PostgreSQL", () => {
  it("searches and counts a fixture account, protects admin and Eduzz records, and removes both the fixture profile and login", async () => {
    const key = `qa-admin-${randomUUID()}`;
    const email = `${key}@example.com`;
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const password = `${randomUUID()}!9Aa`;
    const request = new Request("http://localhost/api/users/fixture", { method: "DELETE" });
    const remove = (id: string) => DELETE(request, { params: Promise.resolve({ id }) });
    const before = await loadDashboardStats();
    try {
      const signup = await client.auth.signUp({ email, password, options: { data: { name: key } } });
      expect(signup.error?.message).toBeUndefined();
      const user = await prisma.user.findUniqueOrThrow({ where: { email } });
      const stats = await loadDashboardStats();
      expect(stats.months.at(-1)!.registrations).toBeGreaterThanOrEqual(before.months.at(-1)!.registrations + 1);
      expect(stats.plans.reduce((sum, plan) => sum + plan.value, 0)).toBe(stats.activeUsers);
      const [, , users] = await searchAdminRecords(key);
      expect(users.map(result => result.id)).toContain(user.id);
      const animal = await prisma.animal.findFirstOrThrow({ where: { rgd: { not: null } }, select: { id: true, rgd: true } });
      const [animals] = await searchAdminRecords(animal.rgd!);
      expect(animals.map(result => result.id)).toContain(animal.id);

      const admin = await prisma.user.create({ data: { email: `actor-${email}`, name: key, role: "USER" } });
      vi.mocked(requireAdminContext).mockRejectedValueOnce(new HttpAuthError("FORBIDDEN", "Acesso restrito", 403));
      expect((await remove(user.id)).status).toBe(403);
      vi.mocked(requireAdminContext).mockResolvedValue({
        userId: admin.id, authUserId: randomUUID(), email: admin.email, role: "ADMIN", isAdmin: true, canViewPremium: true, hasAppAccess: true, planTier: "free",
      });
      expect((await remove(admin.id)).status).toBe(409);

      const contract = await prisma.subscription.create({ data: {
        userId: user.id, plan: "founder", provider: "eduzz", providerSubscriptionId: key,
      } });
      expect((await remove(user.id)).status).toBe(409);
      await prisma.subscription.delete({ where: { id: contract.id } });

      expect((await remove(user.id)).status).toBe(204);
      expect(await prisma.user.count({ where: { id: user.id } })).toBe(0);
      const login = await client.auth.signInWithPassword({ email, password });
      expect(login.data.session).toBeNull();
      expect(await prisma.auditLog.count({ where: { resourceId: user.id, action: "USER_DELETED_BY_ADMIN" } })).toBe(1);
      expect((await remove(user.id)).status).toBe(404);
    } finally {
      const fixtures = await prisma.user.findMany({ where: { email: { in: [email, `actor-${email}`] } }, select: { id: true } });
      const ids = fixtures.map(user => user.id);
      await prisma.auditLog.deleteMany({ where: { OR: [{ actorUserId: { in: ids } }, { resourceId: { in: ids } }] } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
      await prisma.$executeRaw`DELETE FROM auth.users WHERE email = ${email}`;
      await prisma.$disconnect();
    }
  }, 45_000);
});
