import { createHmac, timingSafeEqual } from "node:crypto";
import { type GenealogyFields, type GenealogyQuery, type GenealogyRecord, genealogyFieldSources, normalizeIdentifier, readABCZSnapshot, readPedigree } from "@/lib/genealogy/genealogy-provider";
import { ABCZError } from "./abcz.service";

function secret() {
  const value = process.env.ABCZ_IMPORT_SECRET;
  if (!value || value.length < 32) throw new ABCZError("NOT_CONFIGURED", "Integração indisponível. Configure ABCZ_IMPORT_SECRET com pelo menos 32 caracteres no servidor.", 503);
  return value;
}
export function assertImportConfigured() { secret(); }
const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function issueImportToken(genealogy: GenealogyRecord, query: GenealogyQuery, userId: string, animalId?: string): string {
  const payload = Buffer.from(JSON.stringify({ genealogy, query, userId, animalId: animalId || null, expires: Date.now() + 30 * 60000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyImportToken(token: unknown, userId: string, animalId?: string): { genealogy: GenealogyRecord; query: GenealogyQuery } {
  if (typeof token !== "string" || token.length > 500000) throw new ABCZError("INVALID_IMPORT", "Confirme novamente o resultado da consulta ABCZ.", 400);
  const [payload, signature, extra] = token.split(".");
  const expected = Buffer.from(sign(payload || ""));
  const actual = Buffer.from(signature || "");
  if (extra || actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new ABCZError("INVALID_IMPORT", "Resultado ABCZ inválido. Faça uma nova consulta.", 400);
  let value;
  try { value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); }
  catch { throw new ABCZError("INVALID_IMPORT", "Resultado ABCZ inválido.", 400); }
  if (value.userId !== userId || value.animalId !== (animalId || null) || !Number.isFinite(value.expires) || value.expires < Date.now()) throw new ABCZError("INVALID_IMPORT", "A confirmação ABCZ expirou ou pertence a outro cadastro. Consulte novamente.", 409);
  return { genealogy: value.genealogy, query: value.query };
}

export interface ImportPayload { abczImportToken?: unknown; genealogy?: GenealogyFields; rgd?: string | null; pedigree?: unknown }
export function prepareGenealogyPersistence(body: ImportPayload, existingPedigree: unknown, verified?: { genealogy: GenealogyRecord; query: GenealogyQuery }) {
  const pedigree = { ...readPedigree(existingPedigree), ...readPedigree(body.pedigree) };
  // Client input must never create, replace or remove a trusted snapshot.
  delete pedigree.abcz;
  const previous = readABCZSnapshot(existingPedigree);
  let snapshot = verified ? { version: 1 as const, genealogy: verified.genealogy, fieldSources: {}, status: "confirmed" as const } : previous;
  if (verified && body.rgd && verified.genealogy.animal.rgd && normalizeIdentifier(body.rgd) !== normalizeIdentifier(verified.genealogy.animal.rgd)) throw new ABCZError("IDENTITY_CONFLICT", "O RGD do cadastro difere do animal confirmado na ABCZ.", 409);
  if (verified && verified.query.mode === "rgd" && (!body.rgd || normalizeIdentifier(body.rgd) !== verified.query.rgd)) throw new ABCZError("IDENTITY_CONFLICT", "O RGD mudou após a consulta. Consulte novamente.", 409);
  if (snapshot && body.genealogy) snapshot = { ...snapshot, fieldSources: genealogyFieldSources(body.genealogy, snapshot.genealogy) };
  if (snapshot?.genealogy.animal.rgd && (!body.rgd || normalizeIdentifier(body.rgd) !== normalizeIdentifier(snapshot.genealogy.animal.rgd))) throw new ABCZError("IDENTITY_CONFLICT", "O RGD difere da genealogia ABCZ vinculada. Consulte e confirme o animal novamente.", 409);
  if (snapshot) pedigree.abcz = snapshot;
  const values = Object.values(snapshot?.fieldSources || {});
  const source = values.includes("ABCZ") ? values.includes("manual") ? "ABCZ / manual" : "ABCZ" : "manual";
  return { pedigree: JSON.stringify(pedigree), source: snapshot ? source : body.genealogy?.source?.startsWith("ABCZ") ? "manual" : body.genealogy?.source || "manual",
    lastUpdatedAt: verified ? new Date(verified.genealogy.updatedAt) : undefined };
}
