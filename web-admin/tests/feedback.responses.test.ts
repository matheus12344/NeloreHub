import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getMine, POST as markRead } from "@/app/api/feedback/mine/route";
import { PATCH as editReport, POST as submitReport } from "@/app/api/feedback/route";
import { HttpAuthError, requireAdminContext, requireAppAccess } from "@/lib/auth/server-auth";

const { db, findUser } = vi.hoisted(() => ({ db: {
  findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn(),
}, findUser: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { feedbackReport: db, user: { findUnique: findUser } } }));
vi.mock("@/lib/security/audit", () => ({ recordAuditLog: vi.fn() }));
vi.mock("@/lib/auth/server-auth", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/auth/server-auth")>(),
  requireAppAccess: vi.fn(),
  requireAdminContext: vi.fn(),
}));

const now = new Date("2026-11-27T15:00:00Z");
const author = {
  userId: "report-author", authUserId: "author-auth", email: "author@example.invalid",
  role: "USER", planTier: "founder", isAdmin: false, hasAppAccess: true, canViewPremium: true,
} as const;
const another = { ...author, userId: "another-founder", authUserId: "another-auth" };
const admin = { ...author, userId: "editor", authUserId: "editor-auth", role: "ADMIN", isAdmin: true };
const origin = "https://nelorehubapp.vercel.app";
const report = {
  id: "report-1", userId: author.userId, type: "BUG", title: "Botão com erro",
  description: "Descrição do autor", status: "IN_REVIEW", createdAt: now,
  adminNotes: "Discussão interna", userEmail: author.email, screenshotUrl: "https://example.invalid/private",
  responseText: "Atualize o app.", responseVersion: 2, responsePublishedAt: now, responseReadAt: null,
};

function request(path: string, method = "GET", body?: object) {
  return new Request(`https://nelorehub.vercel.app/api/feedback${path}`, {
    method,
    headers: { Origin: origin, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireAppAccess).mockResolvedValue(author);
  vi.mocked(requireAdminContext).mockResolvedValue(admin);
  findUser.mockImplementation(async ({ where }) => {
    const linked = [author, another].find(account => account.userId === where.id && account.authUserId === where.authUserId);
    return linked ? { id: linked.userId } : null;
  });
});

describe("private founder feedback", () => {
  it("assigns new reports to the verified account instead of the submitted identity", async () => {
    db.create.mockResolvedValue({ id: report.id });
    const response = await submitReport(request("", "POST", {
      title: "Relato", description: "Descrição", userId: another.userId, userEmail: "other@example.invalid",
    }));
    expect(response.status).toBe(201);
    expect(db.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: author.userId, userEmail: author.email }) });
  });

  it("scopes badges, lists and detail reads to the authenticated user and projects only reader fields", async () => {
    db.findFirst.mockImplementation(async ({ where, select }) =>
      where.userId === report.userId ? Object.fromEntries(Object.keys(select).map(key => [key, report[key as keyof typeof report]])) : null);
    db.findMany.mockImplementation(async ({ where }) => where.userId === report.userId ? [{ id: report.id }] : []);

    const response = await getMine(request(`/mine?id=${report.id}`));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(origin);
    const body = await response.json();
    expect(body.report).toMatchObject({ responseText: report.responseText, status: "IN_REVIEW" });
    for (const field of ["userId", "userEmail", "adminNotes", "screenshotUrl"]) expect(body.report).not.toHaveProperty(field);
    expect(await (await getMine(request("/mine?badge=true"))).json()).toEqual({ unreadReportId: report.id });

    vi.mocked(requireAppAccess).mockResolvedValue(another);
    expect((await getMine(request(`/mine?id=${report.id}`))).status).toBe(404);
    expect(await (await getMine(request("/mine?badge=true"))).json()).toEqual({ unreadReportId: null });
    expect(await (await getMine(request("/mine"))).json()).toEqual({ reports: [], nextOffset: null });
  });

  it("restricts read acknowledgements to the author and the exact response revision", async () => {
    db.updateMany.mockResolvedValue({ count: 0 });
    vi.mocked(requireAppAccess).mockResolvedValue(another);
    expect((await markRead(request("/mine", "POST", { id: report.id, version: 1, userId: author.userId }))).status).toBe(200);
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { userId: another.userId, id: report.id, responseVersion: 1, responseReadAt: null },
      data: { responseReadAt: expect.any(Date) },
    });
  });

  it("denies read and submit without founder access", async () => {
    vi.mocked(requireAppAccess).mockResolvedValue({ ...author, planTier: "pro" });
    expect((await getMine(request("/mine"))).status).toBe(403);
    expect((await submitReport(request("", "POST", { title: "a", description: "b" }))).status).toBe(403);
    expect(db.findMany).not.toHaveBeenCalled();
    expect(db.create).not.toHaveBeenCalled();
  });

  it("denies inbox access when the authenticated identity is not linked to the profile", async () => {
    vi.mocked(requireAppAccess).mockResolvedValue({ ...author, authUserId: another.authUserId });
    expect((await getMine(request("/mine"))).status).toBe(403);
    expect(db.findMany).not.toHaveBeenCalled();
  });

  it("publishes status and message together, reopens the unread indicator, and deduplicates a retry", async () => {
    const reply = "Já corrigimos o botão. Atualize o aplicativo.";
    db.findUnique.mockResolvedValueOnce(report).mockResolvedValueOnce({
      ...report, status: "RESOLVED", responseText: reply, responseVersion: 3,
    });
    db.update.mockResolvedValue({ ...report, status: "RESOLVED", responseText: reply, responseVersion: 3 });
    const publish = () => editReport(request("", "PATCH", { id: report.id, status: "RESOLVED", responseText: reply, expectedResponseVersion: 2 }));
    expect((await publish()).status).toBe(200);
    expect((await publish()).status).toBe(200);
    expect(db.update).toHaveBeenCalledTimes(1);
    expect(db.update).toHaveBeenCalledWith({
      where: { id: report.id, status: report.status, responseVersion: 2 },
      data: {
        status: "RESOLVED", adminNotes: undefined, responseText: reply,
        responseVersion: { increment: 1 }, responsePublishedAt: expect.any(Date), responseReadAt: null,
      },
    });
  });

  it("does not replace a newer response with a stale administrative draft", async () => {
    db.findUnique.mockResolvedValueOnce(report);
    const result = await editReport(request("", "PATCH", {
      id: report.id, status: "RESOLVED", responseText: "Resposta antiga", expectedResponseVersion: 1,
    }));
    expect(result.status).toBe(409);
    expect(db.update).not.toHaveBeenCalled();
  });

  it("keeps internal notes separate and refuses publishing to a report without an account", async () => {
    db.findUnique.mockResolvedValueOnce(report).mockResolvedValueOnce({ ...report, userId: null });
    db.update.mockResolvedValue({ ...report, adminNotes: "Nota revisada" });
    expect((await editReport(request("", "PATCH", { id: report.id, adminNotes: "Nota revisada" }))).status).toBe(200);
    expect(db.update.mock.calls[0][0].data).toEqual({ status: undefined, adminNotes: "Nota revisada" });
    expect((await editReport(request("", "PATCH", { id: report.id, status: "RESOLVED", responseText: "Resposta" }))).status).toBe(409);
    expect(db.update).toHaveBeenCalledTimes(1);
  });

  it("denies member access to publishing", async () => {
    vi.mocked(requireAdminContext).mockRejectedValue(new HttpAuthError("FORBIDDEN", "Acesso restrito.", 403));
    expect((await editReport(request("", "PATCH", { id: report.id, responseText: "Resposta" }))).status).toBe(403);
    expect(db.findUnique).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });
});
