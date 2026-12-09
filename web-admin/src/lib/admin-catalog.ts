import { prisma } from "@/lib/prisma";
import { readPedigree } from "@/lib/genealogy/genealogy-provider";
import { buildCatalogIndex, buildVirtualAncestorId, resolveGenealogyFromCatalog } from "@/lib/genealogy/smart-genealogy";

export async function loadAdminCatalogSummary() {
  const animals = await prisma.animal.findMany({
    select: {
      id: true, name: true, alternativeName: true, slug: true, rgd: true, birthDate: true,
      lineage: true, category: true, sex: true, imageUrl: true, pedigree: true, genealogy: true,
      _count: { select: { awards: true } },
    },
  });
  const index = buildCatalogIndex(animals);

  return animals.map(({ pedigree, genealogy, _count, ...animal }) => {
    const ped = readPedigree(pedigree);
    const resolved = resolveGenealogyFromCatalog(animal.id, genealogy, ped, index.byId, index.byRgd, index.byName, 2);

    function ancestor(slot: "father" | "maternalGrandfather", legacyName: unknown) {
      const node = resolved.ancestorMeta[slot];
      const name = node.name || (typeof legacyName === "string" ? legacyName.trim() : "") || null;
      return {
        name,
        rgd: node.rgd,
        href: name ? `/animais/${node.animalId ?? buildVirtualAncestorId({ name, rgd: node.rgd, sex: "M", slot, childId: animal.id })}` : null,
      };
    }

    return {
      ...animal,
      father: ancestor("father", ped.father || ped.pai),
      maternalGrandfather: ancestor("maternalGrandfather", ped.maternalGrandfather || ped.avoMaterno),
      awardsCount: _count.awards,
      hasGenealogy: Boolean(genealogy || resolved.ancestorCount),
      isNewOption: Boolean(ped.isNewOption),
    };
  });
}

export type AdminCatalogItem = Awaited<ReturnType<typeof loadAdminCatalogSummary>>[number];
