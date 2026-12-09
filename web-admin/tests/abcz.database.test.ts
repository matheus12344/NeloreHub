import "./integration-env";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, it } from "vitest";
import { flatGenealogy, readABCZSnapshot } from "@/lib/genealogy/genealogy-provider";
import { prepareGenealogyPersistence } from "@/services/abcz/abcz.import";
import { preventDuplicateABCZAnimal } from "@/services/abcz/abcz.persistence";
import { sample, rgdQuery } from "./helpers";


it.skipIf(process.env.ABCZ_RUN_DB_TEST !== "true")("persiste e reabre genealogia no PostgreSQL real, com rollback", async () => {
  const db = new PrismaClient();
  const marker = `ABCZ-test-${randomUUID()}`;
  const rollback = new Error("intentional-test-rollback");
  try {
    await expect(db.$transaction(async tx => {
      const record = sample();
      const fields = flatGenealogy(record);
      const state = prepareGenealogyPersistence({ rgd: "C001", genealogy: fields }, { legacy: true }, { genealogy: record, query: rgdQuery });
      await preventDuplicateABCZAnimal(tx, record.animal.externalId);
      const created = await tx.animal.create({ data: { name: marker, rgd: "C001", pedigree: state.pedigree,
        genealogy: { create: { ...fields, source: state.source, lastUpdatedAt: state.lastUpdatedAt } } } });
      const reloaded = await tx.animal.findUniqueOrThrow({ where: { id: created.id }, include: { genealogy: true } });
      expect(reloaded.genealogy?.fatherName).toBe("PAI TESTE");
      expect(readABCZSnapshot(reloaded.pedigree)?.genealogy.paternalGrandfather?.father?.name).toBe("BISAVO TESTE");
      await expect(preventDuplicateABCZAnimal(tx, record.animal.externalId)).rejects.toMatchObject({ code: "DUPLICATE_ANIMAL" });
      const edit = prepareGenealogyPersistence({ rgd: "C001", genealogy: { ...fields, fatherName: "EDIÇÃO MANUAL" } }, reloaded.pedigree);
      await tx.animal.update({ where: { id: created.id }, data: { pedigree: edit.pedigree,
        genealogy: { update: { fatherName: "EDIÇÃO MANUAL", source: edit.source } } } });
      const edited = await tx.animal.findUniqueOrThrow({ where: { id: created.id }, include: { genealogy: true } });
      expect(edited.genealogy?.source).toBe("ABCZ / manual");
      expect(JSON.parse(edited.pedigree).legacy).toBe(true);
      expect(readABCZSnapshot(edited.pedigree)?.genealogy.updatedAt).toBe(record.updatedAt);
      throw rollback;
    }, { timeout: 20000 })).rejects.toBe(rollback);
    expect(await db.animal.count({ where: { name: marker } })).toBe(0);
  } finally { await db.$disconnect(); }
}, 30000);
