import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ABCZError, getABCZService, validateQuery } from "@/services/abcz/abcz.service";
import { limitABCZRequests, requireABCZAdmin } from "@/services/abcz/abcz.access";
import { assertImportConfigured, issueImportToken } from "@/services/abcz/abcz.import";


export function genealogyError(error: unknown) {
  const known = error instanceof ABCZError;
  return NextResponse.json({ found: false, code: known ? error.code : "INTERNAL_ERROR", error: known ? error.message : "Não foi possível consultar a genealogia. Tente novamente." },
    { status: known ? error.status : 500, headers: { "Cache-Control": "no-store", ...(known && error.status === 429 ? { "Retry-After": "60" } : {}) } });
}

export async function lookupGenealogy(input: unknown, animalId?: string, refresh = false) {
  const userId = await requireABCZAdmin();
  const query = validateQuery(input);
  if (animalId) {
    // Animals are a shared admin catalog in the existing schema, not tenant-owned.
    if (!await prisma.animal.findUnique({ where: { id: animalId }, select: { id: true } })) throw new ABCZError("NOT_FOUND", "Animal não encontrado.", 404);
  }
  assertImportConfigured();
  limitABCZRequests(userId);
  const records = await getABCZService().search(query, userId, refresh);
  return NextResponse.json({ found: records.length > 0,
    message: records.length ? "Confira a identificação e confirme o animal antes de importar." : "Não encontramos uma genealogia correspondente na base consultada.",
    candidates: records.map(genealogy => ({ genealogy, importToken: issueImportToken(genealogy, query, userId, animalId) })) }, { headers: { "Cache-Control": "no-store" } });
}

