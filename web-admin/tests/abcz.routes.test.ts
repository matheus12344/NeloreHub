import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ admin: vi.fn(), search: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), upsert: vi.fn(), findMany: vi.fn(), queryRaw: vi.fn() }));
vi.mock("@/services/abcz/abcz.access", () => ({ requireABCZAdmin: mocks.admin, limitABCZRequests: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const tx = { animal: { findUnique: mocks.findUnique, findFirst: mocks.findUnique, findMany: mocks.findMany, create: mocks.create, update: mocks.update }, animalGenealogy: { upsert: mocks.upsert }, $queryRaw: mocks.queryRaw };
  return { prisma: { ...tx, $transaction: (callback: (db: typeof tx) => Promise<unknown>) => callback(tx) } };
});
vi.mock("@/services/abcz/abcz.service", async importOriginal => ({ ...await importOriginal<typeof import("@/services/abcz/abcz.service")>(), getABCZService: () => ({ search: mocks.search }) }));
import { POST as lookup } from "@/app/api/genealogy/route";
import { POST as createAnimal } from "@/app/api/animais/route";
import { PUT as editAnimal, GET as readAnimal } from "@/app/api/animais/[id]/route";
import { ABCZError } from "@/services/abcz/abcz.service";
import { issueImportToken, prepareGenealogyPersistence } from "@/services/abcz/abcz.import";
import { flatGenealogy, readABCZSnapshot } from "@/lib/genealogy/genealogy-provider";
import { sample, rgdQuery } from "./helpers";
const request = (url: string, body: unknown) => new Request(`http://localhost${url}`, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
const props = { params: Promise.resolve({ id: "animal" }) };
beforeEach(() => {
  vi.stubEnv("ABCZ_IMPORT_SECRET", "test-only-secret-with-at-least-32-characters");
  mocks.admin.mockResolvedValue("admin"); mocks.findUnique.mockResolvedValue({ id: "animal", pedigree: "{}", genealogy: null });
  mocks.findMany.mockResolvedValue([]); mocks.search.mockResolvedValue([sample()]); mocks.create.mockImplementation(async args => ({ id: "new", ...args.data }));
});
afterEach(() => vi.unstubAllEnvs());

describe("Rotas de consulta e cadastro", () => {
  it("corpo inválido não chega ao serviço", async () => {
    expect((await lookup(request("/api/genealogy", null))).status).toBe(400);
    expect(mocks.search).not.toHaveBeenCalled();
  });
  it("consulta retorna candidatos assinados", async () => {
    const response = await lookup(request("/api/genealogy", { query: rgdQuery }));
    const body = await response.json();
    expect(response.status).toBe(200); expect(body.candidates[0].importToken).toContain(".");
    expect(mocks.search).toHaveBeenCalledWith(rgdQuery, "admin", false);
  });
  it("resultados ambíguos permanecem separados para confirmação", async () => {
    mocks.search.mockResolvedValue([sample(), { ...sample(), animal: { ...sample().animal, name: "OUTRO" } }]);
    const response = await lookup(request("/api/genealogy", { query: rgdQuery }));
    expect((await response.json()).candidates).toHaveLength(2);
  });
  it("animal inexistente não bloqueia cadastro", async () => {
    mocks.search.mockResolvedValue([]);
    const response = await lookup(request("/api/genealogy", { query: rgdQuery }));
    expect(response.status).toBe(200); expect((await response.json()).found).toBe(false);
    expect((await createAnimal(request("/api/animais", { name: "MANUAL", genealogy: { fatherName: "PAI" } }))).status).toBe(201);
  });
  it("sessão sem permissão não chama ABCZ", async () => {
    mocks.admin.mockRejectedValue(new ABCZError("FORBIDDEN", "Sem permissão", 403));
    expect((await lookup(request("/api/genealogy", { query: rgdQuery }))).status).toBe(403);
    expect(mocks.search).not.toHaveBeenCalled();
  });
  it("indisponibilidade das credenciais produz erro recuperável", async () => {
    vi.stubEnv("ABCZ_IMPORT_SECRET", "");
    expect((await lookup(request("/api/genealogy", { query: rgdQuery }))).status).toBe(503);
  });
  it("salva importação e recupera snapshot ao recarregar", async () => {
    const record = sample();
    const response = await createAnimal(request("/api/animais", { name: "TESTE", rgd: "C001", genealogy: flatGenealogy(record), abczImportToken: issueImportToken(record, rgdQuery, "admin") }));
    expect(response.status).toBe(201);
    const saved = await response.json();
    expect(saved.genealogy.create.fatherName).toBe("PAI TESTE");
    mocks.findUnique.mockResolvedValue({ ...saved, genealogy: saved.genealogy.create });
    const reloaded = await readAnimal(new Request("http://localhost/api/animais/animal"), props);
    expect(readABCZSnapshot((await reloaded.json()).pedigree)?.genealogy.paternalGrandfather?.father?.name).toBe("BISAVO TESTE");
  });
  it("atualiza snapshot na edição e preserva campos omitidos", async () => {
    const record = sample();
    mocks.findUnique.mockResolvedValue({ id: "animal", name: "EXISTING", pedigree: '{"legacy":true}', genealogy: { motherName: "MANUAL" } });
    const response = await editAnimal(request("/api/animais/animal", { rgd: "C001", genealogy: { fatherName: "PAI TESTE" }, abczImportToken: issueImportToken(record, rgdQuery, "admin", "animal") }), props);
    expect(response.status).toBe(200);
    expect(mocks.upsert.mock.calls[0][0].update.motherName).toBeUndefined();
    expect(JSON.parse(mocks.update.mock.calls[0][0].data.pedigree).legacy).toBe(true);
    expect(mocks.upsert.mock.calls[0][0].update.lastUpdatedAt).toEqual(new Date(record.updatedAt));
  });
  it("rejeita importação quando RGD mudou sem gravar", async () => {
    const response = await createAnimal(request("/api/animais", { name: "TESTE", rgd: "OTHER", abczImportToken: issueImportToken(sample(), rgdQuery, "admin") }));
    expect(response.status).toBe(409); expect(mocks.create).not.toHaveBeenCalled();
  });
  it("registros com snapshot ABCZ exigem permissão também no salvamento", async () => {
    const snapshot = prepareGenealogyPersistence({ rgd: "C001", genealogy: flatGenealogy(sample()) }, {}, { genealogy: sample(), query: rgdQuery });
    mocks.findUnique.mockResolvedValue({ id: "animal", pedigree: snapshot.pedigree });
    mocks.admin.mockRejectedValue(new ABCZError("FORBIDDEN", "Sem permissão", 403));
    expect((await editAnimal(request("/api/animais/animal", { name: "OTHER" }), props)).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
