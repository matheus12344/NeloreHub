import { describe, expect, it } from "vitest";
import {
  buildCatalogIndex,
  buildVirtualAncestorId,
  detectCircularRelationship,
  enrichAnimalWithResolvedGenealogy,
  extractAncestorSubtreeFromChild,
  findCatalogAnimalForVirtualAncestor,
  findDescendantsForAncestor,
  getSubtreeSlotMapping,
  parseVirtualAncestorId,
  resolveGenealogyFromCatalog,
  syncAnimalRelationshipsAndDescendants,
  validateGenealogyIntegrity,
  type CatalogAnimalNode,
} from "@/lib/genealogy/smart-genealogy";
import { formatAndFilterAnimal, sanitizePublicPedigree } from "@/lib/security/sanitize";

function makeFullFatherNode(): CatalogAnimalNode {
  return {
    id: "nelore-2",
    name: "NELORE 2",
    rgd: "RGD-002",
    sex: "Macho",
    breeder: "Fazenda Pampa",
    genealogy: {
      fatherName: "PAI DO NELORE 2",
      fatherRgd: "RGD-201",
      fatherId: "pai-nelore-2",
      motherName: "MAE DO NELORE 2",
      motherRgd: "RGD-202",
      motherId: "mae-nelore-2",
      paternalGrandfatherName: "AVO PAT NELORE 2",
      paternalGrandfatherRgd: "RGD-211",
      paternalGrandmotherName: "AVOA PAT NELORE 2",
      paternalGrandmotherRgd: "RGD-212",
      maternalGrandfatherName: "AVO MAT NELORE 2",
      maternalGrandfatherRgd: "RGD-221",
      maternalGrandmotherName: "AVOA MAT NELORE 2",
      maternalGrandmotherRgd: "RGD-222",
    },
    pedigree: {
      greatGrandparents: {
        paternalGGF1Name: "BISA PAT 1 NELORE 2",
        paternalGGF1Rgd: "B211",
        paternalGGM1Name: "BISA PAT 2 NELORE 2",
        paternalGGM1Rgd: "B212",
        paternalGGF2Name: "BISA PAT 3 NELORE 2",
        paternalGGF2Rgd: "B213",
        paternalGGM2Name: "BISA PAT 4 NELORE 2",
        paternalGGM2Rgd: "B214",
        maternalGGF1Name: "BISA MAT 1 NELORE 2",
        maternalGGF1Rgd: "B221",
        maternalGGM1Name: "BISA MAT 2 NELORE 2",
        maternalGGM1Rgd: "B222",
        maternalGGF2Name: "BISA MAT 3 NELORE 2",
        maternalGGF2Rgd: "B223",
        maternalGGM2Name: "BISA MAT 4 NELORE 2",
        maternalGGM2Rgd: "B224",
      },
      ancestorLinks: {
        father: "pai-nelore-2",
        mother: "mae-nelore-2",
      },
    },
  };
}

function makeFullMotherNode(): CatalogAnimalNode {
  return {
    id: "nelora-a",
    name: "NELORA A",
    rgd: "RGD-A01",
    sex: "Fêmea",
    breeder: "Fazenda Sol",
    genealogy: {
      fatherName: "PAI DA NELORA A",
      fatherRgd: "RGD-301",
      motherName: "MAE DA NELORA A",
      motherRgd: "RGD-302",
      paternalGrandfatherName: "AVO PAT NELORA A",
      paternalGrandfatherRgd: "RGD-311",
      paternalGrandmotherName: "AVOA PAT NELORA A",
      paternalGrandmotherRgd: "RGD-312",
      maternalGrandfatherName: "AVO MAT NELORA A",
      maternalGrandfatherRgd: "RGD-321",
      maternalGrandmotherName: "AVOA MAT NELORA A",
      maternalGrandmotherRgd: "RGD-322",
    },
    pedigree: {
      greatGrandparents: {
        paternalGGF1Name: "BISA PAT 1 NELORA A",
        paternalGGF1Rgd: "BA11",
        paternalGGM1Name: "BISA PAT 2 NELORA A",
        paternalGGM1Rgd: "BA12",
        paternalGGF2Name: "BISA PAT 3 NELORA A",
        paternalGGF2Rgd: "BA13",
        paternalGGM2Name: "BISA PAT 4 NELORA A",
        paternalGGM2Rgd: "BA14",
        maternalGGF1Name: "BISA MAT 1 NELORA A",
        maternalGGF1Rgd: "BA21",
        maternalGGM1Name: "BISA MAT 2 NELORA A",
        maternalGGM1Rgd: "BA22",
        maternalGGF2Name: "BISA MAT 3 NELORA A",
        maternalGGF2Rgd: "BA23",
        maternalGGM2Name: "BISA MAT 4 NELORA A",
        maternalGGM2Rgd: "BA24",
      },
    },
  };
}

describe("Genealogia Inteligente e Automática (Cenários A–H)", () => {
  it("Cenário A: pai cadastrado com genealogia completa preenche avós, bisavós e trisavós paternos", () => {
    const pai = makeFullFatherNode();
    const avoP = { id: "pai-nelore-2", name: "PAI DO NELORE 2", rgd: "RGD-201", sex: "Macho" };
    const avoM = { id: "mae-nelore-2", name: "MAE DO NELORE 2", rgd: "RGD-202", sex: "Fêmea" };
    const { byId, byRgd } = buildCatalogIndex([pai, avoP, avoM]);

    const resolved = resolveGenealogyFromCatalog(
      "nelore-1",
      { fatherId: "nelore-2", fatherName: "NELORE 2", fatherRgd: "RGD-002" },
      {},
      byId,
      byRgd
    );

    expect(resolved.genealogy.fatherName).toBe("NELORE 2");
    expect(resolved.ancestorLinks.father).toBe("nelore-2");

    // 2ª geração (Avós paternos vindos dos pais do pai)
    expect(resolved.genealogy.paternalGrandfatherName).toBe("PAI DO NELORE 2");
    expect(resolved.genealogy.paternalGrandfatherId).toBe("pai-nelore-2");
    expect(resolved.genealogy.paternalGrandmotherName).toBe("MAE DO NELORE 2");
    expect(resolved.genealogy.paternalGrandmotherId).toBe("mae-nelore-2");

    // 3ª geração (Bisavós paternos vindos dos avós do pai)
    expect(resolved.greatGrandparents.paternalGGF1Name).toBe("AVO PAT NELORE 2");
    expect(resolved.greatGrandparents.paternalGGM2Name).toBe("AVOA MAT NELORE 2");

    // 4ª geração (Trisavós paternos vindos dos 8 bisavós do pai)
    expect(resolved.greatGreatGrandparents.paternalGGGF1Name).toBe("BISA PAT 1 NELORE 2");
    expect(resolved.greatGreatGrandparents.paternalGGGM1Name).toBe("BISA PAT 2 NELORE 2");
    expect(resolved.greatGreatGrandparents.paternalGGGF4Name).toBe("BISA MAT 3 NELORE 2");
    expect(resolved.greatGreatGrandparents.paternalGGGM4Name).toBe("BISA MAT 4 NELORE 2");

    // Subtree mapping helper usado no formulário deve mapear 14 slots descendentes do pai até trisavós
    const fatherSubtree = getSubtreeSlotMapping("father");
    expect(fatherSubtree).toHaveLength(14);
    expect(fatherSubtree.some((m) => m.destSlotOnSubject === "paternalGGGM4")).toBe(true);
  });

  it("Cenário B: pai e mãe cadastrados preenchem ambos os ramos até 4ª geração (30 ancestrais)", () => {
    const pai = makeFullFatherNode();
    const mae = makeFullMotherNode();
    const { byId, byRgd } = buildCatalogIndex([pai, mae]);

    const resolved = resolveGenealogyFromCatalog(
      "nelore-1",
      {
        fatherId: "nelore-2",
        fatherName: "NELORE 2",
        motherId: "nelora-a",
        motherName: "NELORA A",
      },
      {},
      byId,
      byRgd
    );

    expect(resolved.ancestorCount).toBe(30);
    expect(resolved.genealogy.maternalGrandfatherName).toBe("PAI DA NELORA A");
    expect(resolved.greatGrandparents.maternalGGF1Name).toBe("AVO PAT NELORA A");
    expect(resolved.greatGreatGrandparents.maternalGGGF1Name).toBe("BISA PAT 1 NELORA A");
    expect(resolved.greatGreatGrandparents.maternalGGGM4Name).toBe("BISA MAT 4 NELORA A");
  });

  it("Cenário C: genealogia parcial preenche níveis existentes e mantém ausentes como unknown", () => {
    const paiParcial: CatalogAnimalNode = {
      id: "pai-parcial",
      name: "PAI PARCIAL",
      rgd: "P-100",
      sex: "Macho",
      genealogy: {
        fatherName: "AVO P PARCIAL",
        fatherRgd: "AP-1",
      },
      pedigree: {},
    };
    const { byId, byRgd } = buildCatalogIndex([paiParcial]);

    const resolved = resolveGenealogyFromCatalog(
      "filho-c",
      { fatherId: "pai-parcial", fatherName: "PAI PARCIAL" },
      {},
      byId,
      byRgd
    );

    expect(resolved.ancestorMeta.father.status).toBe("linked");
    expect(resolved.ancestorMeta.paternalGrandfather.status).toBe("textual");
    expect(resolved.ancestorMeta.paternalGrandfather.name).toBe("AVO P PARCIAL");
    expect(resolved.ancestorMeta.paternalGGF1.status).toBe("unknown");
    expect(resolved.ancestorMeta.paternalGGGF1.status).toBe("unknown");
    expect(resolved.ancestorCount).toBe(2);
  });

  it("Cenário D: ancestral apenas textual é preservado e exibido sem criar cadastro duplicado", () => {
    const animalComTextuais: CatalogAnimalNode = {
      id: "animal-d",
      name: "ANIMAL D",
      rgd: "D-001",
      sex: "Macho",
      genealogy: {
        fatherName: "TOURO ANTIGO SEM CADASTRO",
        fatherRgd: null,
        motherName: "MATRIZ TEXTUAL",
        motherRgd: "MT-99",
      },
      pedigree: {
        greatGreatGrandparents: {
          paternalGGGF1Name: "TRISAVO HISTORICO",
        },
      },
    };
    const { byId, byRgd } = buildCatalogIndex([animalComTextuais]);

    const enriched = enrichAnimalWithResolvedGenealogy(animalComTextuais, byId, byRgd, {
      preserveResolvedInPedigree: true,
    });

    expect(enriched.resolvedGenealogy?.ancestorMeta.father.status).toBe("textual");
    expect(enriched.resolvedGenealogy?.ancestorMeta.father.animalId).toBeNull();
    expect(enriched.resolvedGenealogy?.ancestorMeta.mother.status).toBe("textual");
    expect(enriched.resolvedGenealogy?.ancestorMeta.paternalGGGF1.status).toBe("textual");
    expect(enriched.resolvedGenealogy?.ancestorMeta.paternalGGGF1.name).toBe("TRISAVO HISTORICO");
    expect(enriched.resolvedGenealogy?.linkedCount).toBe(0);
  });

  it("Cenário E: atualização posterior do pai propaga para descendentes sem sobrescrever conflito silenciosamente", async () => {
    const dbAnimals: Array<CatalogAnimalNode & { pedigree: string }> = [
      {
        id: "pai-e",
        name: "NELORE 2",
        rgd: "N2",
        sex: "Macho",
        genealogy: {
          fatherName: "NOVO AVO PAT",
          fatherRgd: "NAP-1",
          motherName: "NOVA AVOA PAT",
          motherRgd: "NAP-2",
        },
        pedigree: JSON.stringify({
          greatGrandparents: {
            paternalGGF1Name: "TRISAVO RECEM ADICIONADO",
          },
        }),
      },
      {
        id: "filho-e",
        name: "NELORE 1",
        rgd: "N1",
        sex: "Macho",
        genealogy: {
          fatherId: "pai-e",
          fatherName: "NELORE 2",
          fatherRgd: "N2",
          // Avó paterna já confirmada com nome divergente -> deve gerar conflito sem sobrescrever!
          paternalGrandmotherName: "AVOA CONFIRMADA MANUAL",
        },
        pedigree: JSON.stringify({ ancestorLinks: { father: "pai-e" } }),
      },
    ];

    const relationshipUpserts: Array<{ parentAnimalId: string; childAnimalId: string }> = [];
    const tx = {
      animal: {
        findMany: async () => dbAnimals,
        update: async ({ where, data }: { where: { id: string }; data: { pedigree: string } }) => {
          const target = dbAnimals.find((a) => a.id === where.id)!;
          target.pedigree = data.pedigree;
          return target;
        },
      },
      animalGenealogy: {
        upsert: async ({ where, update }: { where: { animalId: string }; update: Record<string, unknown> }) => {
          const target = dbAnimals.find((a) => a.id === where.animalId)!;
          target.genealogy = { ...target.genealogy, ...update };
          return target.genealogy;
        },
      },
      animalRelationship: {
        deleteMany: async () => ({ count: 0 }),
        upsert: async ({ create }: { create: { parentAnimalId: string; childAnimalId: string } }) => {
          relationshipUpserts.push(create);
          return create;
        },
      },
    };

    await syncAnimalRelationshipsAndDescendants(tx, "pai-e");

    const { byId, byRgd } = buildCatalogIndex(dbAnimals);
    const updatedFilho = dbAnimals.find((a) => a.id === "filho-e")!;
    const resolvedFilho = resolveGenealogyFromCatalog(
      "filho-e",
      updatedFilho.genealogy,
      updatedFilho.pedigree,
      byId,
      byRgd
    );

    // Avô paterno e trisavô foram preenchidos automaticamente após update do pai
    expect(updatedFilho.genealogy?.paternalGrandfatherName).toBe("NOVO AVO PAT");
    expect(resolvedFilho.greatGreatGrandparents.paternalGGGF1Name).toBe("TRISAVO RECEM ADICIONADO");

    // Vínculo divergente confirmado NÃO foi sobrescrito e foi sinalizado em conflicts
    expect(resolvedFilho.genealogy.paternalGrandmotherName).toBe("AVOA CONFIRMADA MANUAL");
    expect(resolvedFilho.conflicts).toHaveLength(1);
    expect(resolvedFilho.conflicts[0].slot).toBe("paternalGrandmother");
    expect(resolvedFilho.conflicts[0].linkedName).toBe("NOVA AVOA PAT");
    expect(relationshipUpserts).toEqual([]);
  });

  it("Cenário F: bloqueia auto-parentesco, ciclo indireto (A->B->C->A) e incompatibilidade de sexo", () => {
    const b: CatalogAnimalNode = {
      id: "animal-b",
      name: "ANIMAL B",
      sex: "Macho",
      genealogy: { fatherId: "animal-c", fatherName: "ANIMAL C" },
      pedigree: { ancestorLinks: { father: "animal-c" } },
    };
    const c: CatalogAnimalNode = {
      id: "animal-c",
      name: "ANIMAL C",
      sex: "Macho",
      genealogy: { fatherId: "animal-a", fatherName: "ANIMAL A" },
      pedigree: { ancestorLinks: { father: "animal-a" } },
    };
    const matrix: CatalogAnimalNode = {
      id: "matriz-femea",
      name: "DOADORA X",
      sex: "Fêmea",
    };

    const { byId } = buildCatalogIndex([b, c, matrix]);

    const selfCheck = detectCircularRelationship("animal-a", ["animal-a"], byId);
    expect(selfCheck.hasCycle).toBe(true);

    const indirectCheck = detectCircularRelationship("animal-a", ["animal-b"], byId);
    expect(indirectCheck.hasCycle).toBe(true);
    expect(indirectCheck.path).toEqual(["animal-a", "animal-b", "animal-c", "animal-a"]);

    const cycleIntegrity = validateGenealogyIntegrity(
      "animal-a",
      { fatherId: "animal-b" },
      { ancestorLinks: { father: "animal-b" } },
      byId
    );
    expect(cycleIntegrity.valid).toBe(false);
    expect(cycleIntegrity.code).toBe("CIRCULAR_GENEALOGY");

    const sexIntegrity = validateGenealogyIntegrity(
      "animal-a",
      { fatherId: "matriz-femea" },
      { ancestorLinks: { father: "matriz-femea" } },
      byId
    );
    expect(sexIntegrity.valid).toBe(false);
    expect(sexIntegrity.code).toBe("SEX_MISMATCH");
  });

  it("Cenário G: homônimos nunca vinculam só pelo nome e respeitam estritamente o ID único escolhido", () => {
    const karvadiUm: CatalogAnimalNode = {
      id: "karvadi-1",
      name: "KARVADI IMP.",
      rgd: "K-100",
      sex: "Macho",
      genealogy: { fatherName: "PAI DO KARVADI 1", fatherRgd: "PK-1" },
    };
    const karvadiDois: CatalogAnimalNode = {
      id: "karvadi-2",
      name: "KARVADI IMP.",
      rgd: "K-200",
      sex: "Macho",
      genealogy: { fatherName: "PAI DO KARVADI 2", fatherRgd: "PK-2" },
    };

    const { byId, byRgd } = buildCatalogIndex([karvadiUm, karvadiDois]);

    // Somente nome sem ID nem RGD NÃO auto-vincula a nenhum dos homônimos
    const unresolvedHomonym = resolveGenealogyFromCatalog(
      "filho-homonimo",
      { fatherName: "KARVADI IMP.", fatherRgd: null },
      {},
      byId,
      byRgd
    );
    expect(unresolvedHomonym.ancestorMeta.father.status).toBe("textual");
    expect(unresolvedHomonym.ancestorMeta.father.animalId).toBeNull();
    expect(unresolvedHomonym.genealogy.paternalGrandfatherName).toBeNull();

    // Selecionando explicitamente karvadi-2 pelo ID resolve exclusivamente a árvore de karvadi-2
    const chosenSecond = resolveGenealogyFromCatalog(
      "filho-homonimo",
      { fatherId: "karvadi-2", fatherName: "KARVADI IMP." },
      { ancestorLinks: { father: "karvadi-2" } },
      byId,
      byRgd
    );
    expect(chosenSecond.ancestorLinks.father).toBe("karvadi-2");
    expect(chosenSecond.genealogy.paternalGrandfatherName).toBe("PAI DO KARVADI 2");
  });

  it("Cenário H: respeita privacidade e plano entre produtores mantendo árvore genealógica completa e vínculos", () => {
    const publicSanitized = sanitizePublicPedigree({
      ancestorLinks: { father: "nelore-2", paternalGGF1: "karvadi-1" },
      greatGrandparents: { paternalGGF1Name: "KARVADI IMP." },
      greatGreatGrandparents: { paternalGGGF1Name: "ANCESTRAL 4G" },
      abcz: { importToken: "internal-secret-token", query: { rgd: "123" } },
    });

    expect(publicSanitized.ancestorLinks).toEqual({
      father: "nelore-2",
      paternalGGF1: "karvadi-1",
    });
    expect(publicSanitized.greatGreatGrandparents).toEqual({ paternalGGGF1Name: "ANCESTRAL 4G" });
    expect(publicSanitized.abcz).toBeUndefined();

    const filteredFree = formatAndFilterAnimal(
      {
        id: "animal-outro-produtor",
        name: "GENEARCA PRODUTOR B",
        deps: [{ trait: "iABCZ", value: "24.5" }],
        sellerContact: {
          farmName: "Fazenda B",
          city: "Uberaba",
          uf: "MG",
          whatsapp: "+5534999999999",
          phone: "+5534988888888",
        },
        breederProfile: {
          id: "breeder-b",
          name: "Produtor B",
          phone: "+5534988888888",
          whatsapp: "+5534999999999",
        },
        pedigree: JSON.stringify({
          ancestorLinks: { father: "nelore-2" },
          greatGrandparents: { paternalGGF1Name: "KARVADI IMP." },
          greatGreatGrandparents: { paternalGGGF1Name: "TRISAVO B" },
          abcz: { secret: true },
        }),
      },
      { canViewPremium: false, isAdmin: false }
    );

    // Árvore genealógica e ancestorLinks preservados; dados sensíveis/premium filtrados
    expect(filteredFree.pedigree.ancestorLinks).toEqual({ father: "nelore-2" });
    expect(filteredFree.pedigree.greatGreatGrandparents).toEqual({ paternalGGGF1Name: "TRISAVO B" });
    expect(filteredFree.pedigree.abcz).toBeUndefined();
    expect(filteredFree.deps).toEqual([]);
    expect(filteredFree.hasLockedDeps).toBe(true);
    expect(filteredFree.sellerContact.whatsapp).toBeUndefined();
    expect(filteredFree.breederProfile?.whatsapp).toBe("");
  });

  it("Navegação interativa em todos os ancestrais: gera ficha virtual, desloca subárvore, localiza descendentes e bloqueia vínculo anacrônico", () => {
    const louro: CatalogAnimalNode = {
      id: "louro-1919",
      name: "LOURO",
      rgd: null,
      birthDate: "23/02/1919",
      sex: "Macho",
      genealogy: {
        paternalGrandfatherName: "PAN",
        paternalGrandfatherRgd: "1",
      },
    };
    const pan1934: CatalogAnimalNode = {
      id: "pan-1934",
      name: "PAN",
      rgd: "1",
      birthDate: "1934",
      sex: "Macho",
      genealogy: {
        maternalGrandfatherName: "LOURO",
        maternalGrandfatherRgd: null,
      },
    };
    const chui: CatalogAnimalNode = {
      id: "chui-1",
      name: "CHUÍ",
      rgd: "116",
      birthDate: "1945",
      sex: "Macho",
      genealogy: {
        fatherName: "LOURO",
        fatherRgd: null,
        motherName: "ONÇA ANTIGA",
        maternalGrandfatherName: "INDIANO HISTÓRICO",
        maternalGrandmotherName: "JAGUATIRICA II",
      },
    };

    const { byId, byRgd, byName } = buildCatalogIndex([louro, pan1934, chui]);

    // LOURO (1919) NÃO pode auto-vincular o avô "PAN (1)" a PAN (1934) pois 1934 >= 1919
    const resolvedLouro = resolveGenealogyFromCatalog(
      louro.id,
      louro.genealogy,
      louro.pedigree,
      byId,
      byRgd,
      byName
    );
    expect(resolvedLouro.ancestorMeta.paternalGrandfather.animalId).toBeNull();

    // PAN (1934) pode vincular seu avô materno a LOURO (1919) sem criar ciclo
    const resolvedPan = resolveGenealogyFromCatalog(
      pan1934.id,
      pan1934.genealogy,
      pan1934.pedigree,
      byId,
      byRgd,
      byName
    );
    expect(resolvedPan.ancestorLinks.maternalGrandfather).toBe("louro-1919");

    // Token virtual URL-safe preserva nome com acento, RGD, sexo e deslocamento da subárvore da mãe textual
    const token = buildVirtualAncestorId({
      name: "ONÇA ANTIGA",
      rgd: "PO",
      sex: "F",
      slot: "mother",
      childId: "chui-1",
    });
    const parsed = parseVirtualAncestorId(token);
    expect(parsed).toEqual({
      name: "ONÇA ANTIGA",
      rgd: null,
      sex: "F",
      slot: "mother",
      childId: "chui-1",
    });

    const subtree = extractAncestorSubtreeFromChild(chui, "mother", byId, byRgd, byName);
    expect(subtree.genealogy.fatherName).toBe("INDIANO HISTÓRICO");
    expect(subtree.genealogy.motherName).toBe("JAGUATIRICA II");

    const descendants = findDescendantsForAncestor(
      { name: "ONÇA ANTIGA", rgd: null, sex: "F" },
      byId,
      byRgd,
      byName
    );
    expect(descendants.map((d) => d.animal.id)).toContain("chui-1");

    // Token virtual de um animal que existe no catálogo resolve para o cadastro real
    const regToken = buildVirtualAncestorId({
      name: "PAN",
      rgd: "1",
      sex: "M",
      slot: "father",
      childId: "chui-1",
    });
    const regParsed = parseVirtualAncestorId(regToken)!;
    const matched = findCatalogAnimalForVirtualAncestor(regParsed, byId, byRgd, byName);
    expect(matched?.id).toBe("pan-1934");
  });

  it("Cascata 4 gerações: editar pai do Nelore 3 (Nelore 4) propaga até o trisavô do Nelore 0", async () => {
    const dbState: CatalogAnimalNode[] = [
      {
        id: "nelore-4",
        name: "NELORE 4",
        rgd: "RGD-4",
        sex: "Macho",
        genealogy: null,
        pedigree: "{}",
      },
      {
        id: "nelore-3",
        name: "NELORE 3",
        rgd: "RGD-3",
        sex: "Macho",
        genealogy: {
          fatherName: "NELORE 4",
          fatherRgd: "RGD-4",
          fatherId: "nelore-4",
        },
        pedigree: "{}",
      },
      {
        id: "nelore-2",
        name: "NELORE 2",
        rgd: "RGD-2",
        sex: "Macho",
        // Referencia Nelore 3 apenas por nome (sem fatherId preenchido ainda)
        genealogy: {
          fatherName: "NELORE 3",
          fatherRgd: null,
          fatherId: null,
        },
        pedigree: "{}",
      },
      {
        id: "nelore-1",
        name: "NELORE 1",
        rgd: "RGD-1",
        sex: "Macho",
        genealogy: {
          fatherName: "NELORE 2",
          fatherRgd: "RGD-2",
          fatherId: "nelore-2",
        },
        pedigree: "{}",
      },
      {
        id: "nelore-0",
        name: "NELORE 0",
        rgd: "RGD-0",
        sex: "Macho",
        genealogy: {
          fatherName: "NELORE 1",
          fatherRgd: "RGD-1",
          fatherId: "nelore-1",
        },
        pedigree: "{}",
      },
    ];

    const updatedPedigrees = new Map<string, Record<string, unknown>>();
    const updatedGenealogies = new Map<string, Record<string, unknown>>();

    const mockTx = {
      animal: {
        findMany: async () => dbState,
        update: async ({ where, data }: { where: { id: string }; data: { pedigree: string } }) => {
          updatedPedigrees.set(where.id, JSON.parse(data.pedigree));
        },
      },
      animalGenealogy: {
        upsert: async ({ where, update }: { where: { animalId: string }; update: Record<string, unknown> }) => {
          updatedGenealogies.set(where.animalId, update);
        },
      },
    };

    await syncAnimalRelationshipsAndDescendants(mockTx, "nelore-3");

    // Nelore 2 recebe Nelore 4 como Avô Paterno
    expect(updatedGenealogies.get("nelore-2")?.paternalGrandfatherName).toBe("NELORE 4");
    expect(updatedGenealogies.get("nelore-2")?.paternalGrandfatherId).toBe("nelore-4");

    // Nelore 1 recebe Nelore 4 como Bisavô Paterno 1
    const ped1 = updatedPedigrees.get("nelore-1") as {
      greatGrandparents?: Record<string, string>;
      ancestorLinks?: Record<string, string>;
    };
    expect(ped1?.greatGrandparents?.paternalGGF1Name).toBe("NELORE 4");
    expect(ped1?.ancestorLinks?.paternalGGF1).toBe("nelore-4");

    // Nelore 0 recebe Nelore 4 como Trisavô Paterno 1 (4ª geração)
    const ped0 = updatedPedigrees.get("nelore-0") as {
      greatGreatGrandparents?: Record<string, string>;
      ancestorLinks?: Record<string, string>;
    };
    expect(ped0?.greatGreatGrandparents?.paternalGGGF1Name).toBe("NELORE 4");
    expect(ped0?.ancestorLinks?.paternalGGGF1).toBe("nelore-4");
  });
});
