import type { Prisma } from "@prisma/client";
import { readABCZSnapshot, type GenealogyFields, ancestorRoles } from "@/lib/genealogy/genealogy-provider";
import { ABCZError } from "./abcz.service";

/** No new animal rows are created for ancestors. Existing local links survive unchanged identities unless superseded by explicit ID. */
export function genealogyLinkUpdates(current: GenealogyFields | null, next: GenealogyFields) {
  const updates: Partial<Record<`${typeof ancestorRoles[number]}Id`, string | null>> = {};
  for (const role of ancestorRoles) {
    const idKey = `${role}Id` as const;
    if (idKey in next && next[idKey] !== undefined) {
      updates[idKey] = typeof next[idKey] === "string" && next[idKey]!.trim() ? next[idKey]!.trim() : null;
      continue;
    }
    if (!current) continue;
    const changed = (["Name", "Rgd"] as const).some(suffix => {
      const key = `${role}${suffix}` as const;
      return key in next && (next[key]?.trim() || null) !== (current[key]?.trim() || null);
    });
    if (changed) updates[idKey] = null;
  }
  return updates;
}

export async function preventDuplicateABCZAnimal(tx: Prisma.TransactionClient, externalId: string | null, animalId?: string) {
  if (!externalId) return;
  // Transaction-scoped lock closes the race between two imports of the same canonical key.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${externalId}))::text`;
  const candidates = await tx.animal.findMany({ where: { ...(animalId ? { id: { not: animalId } } : {}), pedigree: { contains: externalId } }, select: { pedigree: true } });
  if (candidates.some(candidate => readABCZSnapshot(candidate.pedigree)?.genealogy.animal.externalId === externalId)) throw new ABCZError("DUPLICATE_ANIMAL", "Este animal ABCZ já está vinculado a outro cadastro. Edite o registro existente.", 409);
}
