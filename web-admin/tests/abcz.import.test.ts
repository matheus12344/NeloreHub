import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { issueImportToken, prepareGenealogyPersistence, verifyImportToken } from "@/services/abcz/abcz.import";
import { flatGenealogy, mergeGenealogy, readABCZSnapshot } from "@/lib/genealogy/genealogy-provider";
import { genealogyLinkUpdates, preventDuplicateABCZAnimal } from "@/services/abcz/abcz.persistence";
import type { Prisma } from "@prisma/client";
import { sample, rgdQuery } from "./helpers";

beforeEach(() => vi.stubEnv("ABCZ_IMPORT_SECRET", "test-only-secret-with-at-least-32-characters"));
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("Confirmação, persistência e proteção de dados manuais", () => {
  it("token assinado é vinculado a usuário e cadastro", () => {
    const token = issueImportToken(sample(), rgdQuery, "admin", "animal");
    expect(verifyImportToken(token, "admin", "animal").genealogy.animal.rgd).toBe("C001");
    expect(() => verifyImportToken(token, "other", "animal")).toThrow();
    expect(() => verifyImportToken(token, "admin", "other")).toThrow();
    expect(() => verifyImportToken(token + "tampered", "admin", "animal")).toThrow();
  });
  it("tokens expirados não permitem importação", () => {
    vi.useFakeTimers();
    const token = issueImportToken(sample(), rgdQuery, "admin");
    vi.advanceTimersByTime(31 * 60000);
    expect(() => verifyImportToken(token, "admin")).toThrow("expirou");
  });
  it("credenciais de assinatura ausentes não usam segredo previsível", () => {
    vi.stubEnv("ABCZ_IMPORT_SECRET", "");
    expect(() => issueImportToken(sample(), rgdQuery, "admin")).toThrow("ABCZ_IMPORT_SECRET");
  });
  it("preserva pares manuais; não mistura nome antigo com novo RGD", () => {
    const merged = mergeGenealogy({ fatherName: "PAI MANUAL", fatherRgd: "", motherName: "" }, sample(), false);
    expect(merged.fatherName).toBe("PAI MANUAL"); expect(merged.fatherRgd).toBe("");
    expect(merged.motherName).toBe("MAE TESTE");
  });
  it("substituição confirmada preserva parentes ausentes da fonte", () => {
    const merged = mergeGenealogy({ fatherName: "MANUAL", fatherRgd: "OLD", maternalGrandmotherName: "AVO MANUAL" }, sample(), true);
    expect(merged.fatherRgd).toBe("P002"); expect(merged.maternalGrandmotherName).toBe("AVO MANUAL");
  });
  it("não mantém identificador antigo ao substituir um nome sem RGD retornado", () => {
    const record = sample(); record.father!.rgd = null;
    const merged = mergeGenealogy({ fatherName: "MANUAL", fatherRgd: "OLD" }, record, true);
    expect(merged.fatherName).toBe("PAI TESTE"); expect(merged.fatherRgd).toBe("");
  });
  it("salva árvore completa no JSON existente e mantém outras chaves", () => {
    const record = sample();
    const result = prepareGenealogyPersistence({ rgd: " c 001 ", genealogy: flatGenealogy(record) }, { legacy: "preserved", father: "old-layout" }, { genealogy: record, query: rgdQuery });
    const persisted = JSON.parse(result.pedigree);
    expect(persisted.legacy).toBe("preserved"); expect(persisted.father).toBe("old-layout");
    expect(readABCZSnapshot(result.pedigree)?.genealogy.paternalGrandfather?.father?.name).toBe("BISAVO TESTE");
    expect(result.source).toBe("ABCZ"); expect(result.lastUpdatedAt?.toISOString()).toBe(record.updatedAt);
  });
  it("distingue dados manuais e não muda data de sincronização numa edição manual", () => {
    const record = sample();
    const first = prepareGenealogyPersistence({ rgd: "C001", genealogy: flatGenealogy(record) }, {}, { genealogy: record, query: rgdQuery });
    const updated = prepareGenealogyPersistence({ rgd: "C001", genealogy: { ...flatGenealogy(record), fatherName: "MANUAL" } }, first.pedigree);
    expect(updated.source).toBe("ABCZ / manual"); expect(updated.lastUpdatedAt).toBeUndefined();
    expect(readABCZSnapshot(updated.pedigree)?.fieldSources.fatherName).toBe("manual");
    expect(readABCZSnapshot(updated.pedigree)?.genealogy.updatedAt).toBe(record.updatedAt);
  });
  it("ignora snapshot/source ABCZ forjados pelo cliente", () => {
    const result = prepareGenealogyPersistence({ pedigree: { abcz: { version: 1, genealogy: sample() } }, genealogy: { source: "ABCZ" } }, {});
    expect(JSON.parse(result.pedigree).abcz).toBeUndefined(); expect(result.source).toBe("manual");
  });
  it("rejeita mudança de identidade após confirmação", () => {
    expect(() => prepareGenealogyPersistence({ rgd: "OUTRO" }, {}, { genealogy: sample(), query: rgdQuery })).toThrow("RGD");
    expect(() => prepareGenealogyPersistence({ rgd: "" }, {}, { genealogy: sample(), query: rgdQuery })).toThrow("RGD");
  });
  it("limpa links locais apenas quando a identidade do parente muda", () => {
    expect(genealogyLinkUpdates({ fatherName: "OLD", motherName: "SAME" }, { fatherName: "NEW", motherName: "SAME" })).toEqual({ fatherId: null });
  });
  it("bloqueia duplicação do mesmo animal ABCZ com chave canônica", async () => {
    const record = sample();
    const persisted = prepareGenealogyPersistence({ rgd: "C001", genealogy: flatGenealogy(record) }, {}, { genealogy: record, query: rgdQuery });
    const tx = { $queryRaw: vi.fn(), animal: { findMany: vi.fn().mockResolvedValue([{ pedigree: persisted.pedigree }]) } } as unknown as Prisma.TransactionClient;
    await expect(preventDuplicateABCZAnimal(tx, "SUI:TEST:0001")).rejects.toMatchObject({ code: "DUPLICATE_ANIMAL" });
    expect(tx.$queryRaw).toHaveBeenCalledOnce();
  });
});
