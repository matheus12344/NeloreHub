import {
  readABCZSnapshot,
  readPedigree,
  type AncestorData,
} from "./genealogy-provider";

export const GEN1_SLOTS = ["father", "mother"] as const;
export const GEN2_SLOTS = [
  "paternalGrandfather",
  "paternalGrandmother",
  "maternalGrandfather",
  "maternalGrandmother",
] as const;
export const GEN3_SLOTS = [
  "paternalGGF1",
  "paternalGGM1",
  "paternalGGF2",
  "paternalGGM2",
  "maternalGGF1",
  "maternalGGM1",
  "maternalGGF2",
  "maternalGGM2",
] as const;
export const GEN4_SLOTS = [
  "paternalGGGF1",
  "paternalGGGM1",
  "paternalGGGF2",
  "paternalGGGM2",
  "paternalGGGF3",
  "paternalGGGM3",
  "paternalGGGF4",
  "paternalGGGM4",
  "maternalGGGF1",
  "maternalGGGM1",
  "maternalGGGF2",
  "maternalGGGM2",
  "maternalGGGF3",
  "maternalGGGM3",
  "maternalGGGF4",
  "maternalGGGM4",
] as const;

export const ANCESTOR_SLOT_KEYS = [
  ...GEN1_SLOTS,
  ...GEN2_SLOTS,
  ...GEN3_SLOTS,
  ...GEN4_SLOTS,
] as const;

export type AncestorSlotKey = (typeof ANCESTOR_SLOT_KEYS)[number];
export type AncestorLinks = Partial<Record<AncestorSlotKey, string | null>>;
export type AncestorStatus = "linked" | "textual" | "unknown";

export interface GenealogyConflict {
  slot: AncestorSlotKey;
  slotLabel: string;
  localName: string | null;
  localRgd: string | null;
  localAnimalId: string | null;
  linkedName: string | null;
  linkedRgd: string | null;
  linkedAnimalId: string | null;
  sourceAncestorName: string;
}

export interface AncestorNodeMeta {
  status: AncestorStatus;
  animalId: string | null;
  name: string | null;
  rgd: string | null;
  conflict?: GenealogyConflict;
}

export interface CatalogAnimalNode {
  id: string;
  name: string;
  alternativeName?: string | null;
  rgd?: string | null;
  sex?: string | null;
  category?: string | null;
  lineage?: string | null;
  breeder?: string | null;
  birthDate?: string | null;
  imageUrl?: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  genealogy?: Record<string, any> | null;
  pedigree?: unknown;
}

export interface ResolvedGenealogyTree {
  genealogy: Record<string, string | null>;
  greatGrandparents: Record<string, string | null>;
  greatGreatGrandparents: Record<string, string | null>;
  ancestorLinks: AncestorLinks;
  ancestorMeta: Record<AncestorSlotKey, AncestorNodeMeta>;
  conflicts: GenealogyConflict[];
  ancestorCount: number;
  linkedCount: number;
}

export interface CycleCheckResult {
  hasCycle: boolean;
  path: string[];
  message?: string;
}

type AbczPathSegment =
  | "father"
  | "mother"
  | "paternalGrandfather"
  | "paternalGrandmother"
  | "maternalGrandfather"
  | "maternalGrandmother";

interface SlotDescriptor {
  key: AncestorSlotKey;
  generation: 1 | 2 | 3 | 4;
  sex: "M" | "F";
  label: string;
  childKey: AncestorSlotKey | null;
  parentSide: "father" | "mother";
  /** Path inside AncestorData from root animal */
  abczPath: readonly AbczPathSegment[];
}

export const SLOT_DESCRIPTORS: readonly SlotDescriptor[] = [
  // Nível 1 — Pais (2)
  { key: "father", generation: 1, sex: "M", label: "Pai", childKey: null, parentSide: "father", abczPath: ["father"] },
  { key: "mother", generation: 1, sex: "F", label: "Mãe", childKey: null, parentSide: "mother", abczPath: ["mother"] },

  // Nível 2 — Avós (4)
  { key: "paternalGrandfather", generation: 2, sex: "M", label: "Avô Paterno", childKey: "father", parentSide: "father", abczPath: ["father", "father"] },
  { key: "paternalGrandmother", generation: 2, sex: "F", label: "Avó Paterna", childKey: "father", parentSide: "mother", abczPath: ["father", "mother"] },
  { key: "maternalGrandfather", generation: 2, sex: "M", label: "Avô Materno", childKey: "mother", parentSide: "father", abczPath: ["mother", "father"] },
  { key: "maternalGrandmother", generation: 2, sex: "F", label: "Avó Materna", childKey: "mother", parentSide: "mother", abczPath: ["mother", "mother"] },

  // Nível 3 — Bisavós (8)
  { key: "paternalGGF1", generation: 3, sex: "M", label: "Bisavô Paterno (Pai do Avô P.)", childKey: "paternalGrandfather", parentSide: "father", abczPath: ["paternalGrandfather", "father"] },
  { key: "paternalGGM1", generation: 3, sex: "F", label: "Bisavó Paterna (Mãe do Avô P.)", childKey: "paternalGrandfather", parentSide: "mother", abczPath: ["paternalGrandfather", "mother"] },
  { key: "paternalGGF2", generation: 3, sex: "M", label: "Bisavô Paterno (Pai da Avó P.)", childKey: "paternalGrandmother", parentSide: "father", abczPath: ["paternalGrandmother", "father"] },
  { key: "paternalGGM2", generation: 3, sex: "F", label: "Bisavó Paterna (Mãe da Avó P.)", childKey: "paternalGrandmother", parentSide: "mother", abczPath: ["paternalGrandmother", "mother"] },
  { key: "maternalGGF1", generation: 3, sex: "M", label: "Bisavô Materno (Pai do Avô M.)", childKey: "maternalGrandfather", parentSide: "father", abczPath: ["maternalGrandfather", "father"] },
  { key: "maternalGGM1", generation: 3, sex: "F", label: "Bisavó Materna (Mãe do Avô M.)", childKey: "maternalGrandfather", parentSide: "mother", abczPath: ["maternalGrandfather", "mother"] },
  { key: "maternalGGF2", generation: 3, sex: "M", label: "Bisavô Materno (Pai da Avó M.)", childKey: "maternalGrandmother", parentSide: "father", abczPath: ["maternalGrandmother", "father"] },
  { key: "maternalGGM2", generation: 3, sex: "F", label: "Bisavó Materna (Mãe da Avó M.)", childKey: "maternalGrandmother", parentSide: "mother", abczPath: ["maternalGrandmother", "mother"] },

  // Nível 4 — Trisavós (16)
  { key: "paternalGGGF1", generation: 4, sex: "M", label: "Trisavô Paterno 1", childKey: "paternalGGF1", parentSide: "father", abczPath: ["paternalGrandfather", "father", "father"] },
  { key: "paternalGGGM1", generation: 4, sex: "F", label: "Trisavó Paterna 1", childKey: "paternalGGF1", parentSide: "mother", abczPath: ["paternalGrandfather", "father", "mother"] },
  { key: "paternalGGGF2", generation: 4, sex: "M", label: "Trisavô Paterno 2", childKey: "paternalGGM1", parentSide: "father", abczPath: ["paternalGrandfather", "mother", "father"] },
  { key: "paternalGGGM2", generation: 4, sex: "F", label: "Trisavó Paterna 2", childKey: "paternalGGM1", parentSide: "mother", abczPath: ["paternalGrandfather", "mother", "mother"] },
  { key: "paternalGGGF3", generation: 4, sex: "M", label: "Trisavô Paterno 3", childKey: "paternalGGF2", parentSide: "father", abczPath: ["paternalGrandmother", "father", "father"] },
  { key: "paternalGGGM3", generation: 4, sex: "F", label: "Trisavó Paterna 3", childKey: "paternalGGF2", parentSide: "mother", abczPath: ["paternalGrandmother", "father", "mother"] },
  { key: "paternalGGGF4", generation: 4, sex: "M", label: "Trisavô Paterno 4", childKey: "paternalGGM2", parentSide: "father", abczPath: ["paternalGrandmother", "mother", "father"] },
  { key: "paternalGGGM4", generation: 4, sex: "F", label: "Trisavó Paterna 4", childKey: "paternalGGM2", parentSide: "mother", abczPath: ["paternalGrandmother", "mother", "mother"] },
  { key: "maternalGGGF1", generation: 4, sex: "M", label: "Trisavô Materno 1", childKey: "maternalGGF1", parentSide: "father", abczPath: ["maternalGrandfather", "father", "father"] },
  { key: "maternalGGGM1", generation: 4, sex: "F", label: "Trisavó Materna 1", childKey: "maternalGGF1", parentSide: "mother", abczPath: ["maternalGrandfather", "father", "mother"] },
  { key: "maternalGGGF2", generation: 4, sex: "M", label: "Trisavô Materno 2", childKey: "maternalGGM1", parentSide: "father", abczPath: ["maternalGrandfather", "mother", "father"] },
  { key: "maternalGGGM2", generation: 4, sex: "F", label: "Trisavó Materna 2", childKey: "maternalGGM1", parentSide: "mother", abczPath: ["maternalGrandfather", "mother", "mother"] },
  { key: "maternalGGGF3", generation: 4, sex: "M", label: "Trisavô Materno 3", childKey: "maternalGGF2", parentSide: "father", abczPath: ["maternalGrandmother", "father", "father"] },
  { key: "maternalGGGM3", generation: 4, sex: "F", label: "Trisavó Materna 3", childKey: "maternalGGF2", parentSide: "mother", abczPath: ["maternalGrandmother", "father", "mother"] },
  { key: "maternalGGGF4", generation: 4, sex: "M", label: "Trisavô Materno 4", childKey: "maternalGGM2", parentSide: "father", abczPath: ["maternalGrandmother", "mother", "father"] },
  { key: "maternalGGGM4", generation: 4, sex: "F", label: "Trisavó Materna 4", childKey: "maternalGGM2", parentSide: "mother", abczPath: ["maternalGrandmother", "mother", "mother"] },
] as const;

const SLOT_BY_KEY = new Map<AncestorSlotKey, SlotDescriptor>(
  SLOT_DESCRIPTORS.map((d) => [d.key, d])
);

const CHILD_PARENTS_MAP: Record<AncestorSlotKey, { father: AncestorSlotKey | null; mother: AncestorSlotKey | null }> = (() => {
  const map = {} as Record<AncestorSlotKey, { father: AncestorSlotKey | null; mother: AncestorSlotKey | null }>;
  for (const key of ANCESTOR_SLOT_KEYS) {
    map[key] = { father: null, mother: null };
  }
  for (const d of SLOT_DESCRIPTORS) {
    if (d.childKey) {
      map[d.childKey][d.parentSide] = d.key;
    }
  }
  return map;
})();

const PLACEHOLDER_TOKENS = new Set([
  "",
  "-",
  "ND",
  "NI",
  "PO",
  "OM",
  "IMP",
  "POI",
  "IMPORTADO",
  "IMPORTADA",
  "INDIA",
  "NAOINFORMADO",
  "NAO INFORMADO",
]);

function cleanText(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  const normUpper = trimmed
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  if (!trimmed || PLACEHOLDER_TOKENS.has(normUpper)) return null;
  return trimmed;
}

export function normalizeRgdKey(rgd: unknown): string {
  if (typeof rgd !== "string") return "";
  const cleaned = rgd
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*-\s*PO$/i, "")
    .replace(/[^A-Z0-9]/gi, "")
    .toUpperCase();
  if (!cleaned || PLACEHOLDER_TOKENS.has(cleaned)) return "";
  return cleaned;
}

export function isMeaningfulRgd(rgd: unknown): rgd is string {
  if (typeof rgd !== "string") return false;
  const norm = normalizeRgdKey(rgd);
  return Boolean(norm && !PLACEHOLDER_TOKENS.has(norm));
}

export function normalizeName(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function getAnimalNameLookupVariants(name: string | null | undefined): string[] {
  const exact = normalizeName(name);
  if (!exact || PLACEHOLDER_TOKENS.has(exact)) return [];
  const stripped = exact
    .replace(/\s*\((?:R|POI|IMP\.?)\)\s*$/gi, "")
    .replace(/\s+(?:IMP\.?|POI|PO)\s*$/gi, "")
    .trim();
  if (stripped && stripped !== exact && !PLACEHOLDER_TOKENS.has(stripped)) {
    return [exact, stripped];
  }
  return [exact];
}

function normalizeSex(rawSex: unknown): "M" | "F" | null {
  if (typeof rawSex !== "string") return null;
  const upper = rawSex.trim().toUpperCase();
  if (!upper || upper === "ND" || upper === "NI") return null;
  if (upper.startsWith("F") || upper.includes("FEM")) return "F";
  if (upper.startsWith("M") || upper.includes("MAC")) return "M";
  return null;
}

function readAbczNodeAtPath(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  abczGen: Record<string, any> | undefined,
  path: readonly AbczPathSegment[]
): { name: string | null; rgd: string | null } {
  if (!abczGen || path.length === 0) return { name: null, rgd: null };
  const [first, ...rest] = path;
  let curr: AncestorData | null | undefined = abczGen[first];
  for (const step of rest) {
    if (!curr) break;
    if (step === "father" || step === "mother") {
      curr = curr[step];
    } else {
      curr = undefined;
    }
  }
  return {
    name: cleanText(curr?.name),
    rgd: cleanText(curr?.rgd),
  };
}

/**
 * Lê um nó direto de um animal (sem recursão no catálogo ainda) para cada uma das 30 posições.
 */
function readDirectSlots(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawGenealogy: Record<string, any> | null | undefined,
  rawPedigree: unknown
): Record<AncestorSlotKey, { name: string | null; rgd: string | null; animalId: string | null }> {
  const pedObj = readPedigree(rawPedigree);
  const links = (pedObj.ancestorLinks && typeof pedObj.ancestorLinks === "object"
    ? (pedObj.ancestorLinks as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const ggp = (pedObj.greatGrandparents && typeof pedObj.greatGrandparents === "object"
    ? (pedObj.greatGrandparents as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const rawGggpObj = pedObj.greatGreatGrandparents ?? pedObj.fourthGeneration;
  const gggp = (rawGggpObj && typeof rawGggpObj === "object"
    ? (rawGggpObj as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const abczGen = readABCZSnapshot(pedObj)?.genealogy;

  const out = {} as Record<AncestorSlotKey, { name: string | null; rgd: string | null; animalId: string | null }>;

  for (const desc of SLOT_DESCRIPTORS) {
    const k = desc.key;
    let name: string | null = null;
    let rgd: string | null = null;
    let animalId: string | null = typeof links[k] === "string" && links[k] ? (links[k] as string).trim() : null;

    if (desc.generation === 1 || desc.generation === 2) {
      name = cleanText(rawGenealogy?.[`${k}Name`]);
      rgd = cleanText(rawGenealogy?.[`${k}Rgd`]);
      const colId = rawGenealogy?.[`${k}Id`];
      if (!animalId && typeof colId === "string" && colId.trim()) {
        animalId = colId.trim();
      }
      if (!name || !rgd) {
        let abczNode: { name: string | null; rgd: string | null } = { name: null, rgd: null };
        if (desc.generation === 1) {
          abczNode = readAbczNodeAtPath(abczGen, [k as "father" | "mother"]);
        } else {
          const gen2Node = abczGen?.[
            k as "paternalGrandfather" | "paternalGrandmother" | "maternalGrandfather" | "maternalGrandmother"
          ];
          abczNode = {
            name: cleanText(gen2Node?.name),
            rgd: cleanText(gen2Node?.rgd),
          };
        }
        if (!name) name = abczNode.name;
        if (!rgd) rgd = abczNode.rgd;
      }
    } else if (desc.generation === 3) {
      name = cleanText(ggp[`${k}Name`]);
      rgd = cleanText(ggp[`${k}Rgd`]);
      if (!name || !rgd) {
        const abczNode = readAbczNodeAtPath(abczGen, desc.abczPath);
        if (!name) name = abczNode.name;
        if (!rgd) rgd = abczNode.rgd;
      }
    } else {
      name = cleanText(gggp[`${k}Name`]);
      rgd = cleanText(gggp[`${k}Rgd`]);
      if (!name || !rgd) {
        const abczNode = readAbczNodeAtPath(abczGen, desc.abczPath);
        if (!name) name = abczNode.name;
        if (!rgd) rgd = abczNode.rgd;
      }
    }

    out[k] = { name, rgd, animalId };
  }

  return out;
}

function addUniqueNode(map: Map<string, CatalogAnimalNode[]>, key: string, animal: CatalogAnimalNode) {
  if (!key) return;
  const list = map.get(key);
  if (!list) {
    map.set(key, [animal]);
  } else if (!list.some((item) => item.id === animal.id)) {
    list.push(animal);
  }
}

function buildNameIndexFromMap(catalogById: Map<string, CatalogAnimalNode>): Map<string, CatalogAnimalNode[]> {
  const byName = new Map<string, CatalogAnimalNode[]>();
  for (const animal of catalogById.values()) {
    for (const rawNm of [animal.name, animal.alternativeName]) {
      for (const variant of getAnimalNameLookupVariants(rawNm)) {
        addUniqueNode(byName, variant, animal);
      }
    }
  }
  return byName;
}

const CATALOG_NAME_INDEX_CACHE = new WeakMap<
  Map<string, CatalogAnimalNode>,
  Map<string, CatalogAnimalNode[]>
>();

export function buildCatalogIndex(animals: CatalogAnimalNode[]) {
  const byId = new Map<string, CatalogAnimalNode>();
  const byRgd = new Map<string, CatalogAnimalNode[]>();
  const byName = new Map<string, CatalogAnimalNode[]>();

  for (const animal of animals) {
    if (!animal?.id) continue;
    byId.set(animal.id, animal);
    if (isMeaningfulRgd(animal.rgd)) {
      addUniqueNode(byRgd, normalizeRgdKey(animal.rgd), animal);
    }
    for (const rawNm of [animal.name, animal.alternativeName]) {
      for (const variant of getAnimalNameLookupVariants(rawNm)) {
        addUniqueNode(byName, variant, animal);
      }
    }
  }

  CATALOG_NAME_INDEX_CACHE.set(byId, byName);
  return { byId, byRgd, byName };
}

function extractBirthYear(birthDate: unknown): number | null {
  if (typeof birthDate !== "string") return null;
  const match = birthDate.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
  return match ? parseInt(match[1], 10) : null;
}

function filterCompatibleCandidates(
  list: CatalogAnimalNode[],
  expectedSex: "M" | "F",
  targetAnimalId: string | null | undefined,
  catalogById: Map<string, CatalogAnimalNode>,
  visitedIds: Set<string>
): CatalogAnimalNode[] {
  const targetYear = targetAnimalId ? extractBirthYear(catalogById.get(targetAnimalId)?.birthDate) : null;

  return list.filter((c) => {
    if (c.id === targetAnimalId || visitedIds.has(c.id)) return false;
    const cSex = normalizeSex(c.sex);
    if (cSex !== null && cSex !== expectedSex) return false;
    const candYear = extractBirthYear(c.birthDate);
    if (targetYear !== null && candYear !== null && candYear >= targetYear) {
      return false;
    }
    if (targetAnimalId && detectCircularRelationship(targetAnimalId, [c.id], catalogById).hasCycle) {
      return false;
    }
    return true;
  });
}

function findUnambiguousCatalogMatch(
  animalId: string | null,
  name: string | null,
  rgd: string | null,
  expectedSex: "M" | "F",
  targetAnimalId: string | null | undefined,
  catalogById: Map<string, CatalogAnimalNode>,
  catalogByRgd: Map<string, CatalogAnimalNode[]>,
  catalogByName: Map<string, CatalogAnimalNode[]>,
  visitedIds: Set<string>
): CatalogAnimalNode | null {
  if (animalId && animalId !== targetAnimalId && !visitedIds.has(animalId)) {
    const found = catalogById.get(animalId);
    if (found) {
      const targetYear = targetAnimalId ? extractBirthYear(catalogById.get(targetAnimalId)?.birthDate) : null;
      const candYear = extractBirthYear(found.birthDate);
      const invalidChronology = targetYear !== null && candYear !== null && candYear >= targetYear;
      if (!invalidChronology) {
        return found;
      }
    }
  }

  // Correspondência inequívoca por RGD válido normalizado
  if (isMeaningfulRgd(rgd)) {
    const candidates = filterCompatibleCandidates(
      catalogByRgd.get(normalizeRgdKey(rgd)) || [],
      expectedSex,
      targetAnimalId,
      catalogById,
      visitedIds
    );
    if (candidates.length === 1) {
      return candidates[0];
    }
    return null;
  }

  // Quando não há RGD significativo, permite vínculo somente se houver correspondência única e inequívoca de nome+sexo (nunca homônimos)
  if (name && catalogByName.size > 0) {
    for (const variant of getAnimalNameLookupVariants(name)) {
      const candidates = filterCompatibleCandidates(
        catalogByName.get(variant) || [],
        expectedSex,
        targetAnimalId,
        catalogById,
        visitedIds
      );
      if (candidates.length === 1) {
        return candidates[0];
      }
      if (candidates.length > 1) {
        return null;
      }
    }
  }

  return null;
}

function isSameAncestorIdentity(
  a: { animalId: string | null; rgd: string | null; name: string | null },
  b: { animalId: string | null; rgd: string | null; name: string | null }
): boolean {
  if (a.animalId && b.animalId) {
    return a.animalId === b.animalId;
  }
  if (isMeaningfulRgd(a.rgd) && isMeaningfulRgd(b.rgd)) {
    return normalizeRgdKey(a.rgd) === normalizeRgdKey(b.rgd);
  }
  const na = normalizeName(a.name);
  const nb = normalizeName(b.name);
  if (na && nb) {
    return na === nb;
  }
  return false;
}

function readAncestorOffsetSlot(
  ancestor: CatalogAnimalNode,
  fromChildGen: 1 | 2 | 3,
  // Mapeia um caminho relativo ("father"/"mother") na árvore de `ancestor`
  relativePath: readonly ("father" | "mother")[]
): AncestorSlotKey | null {
  let curr: AncestorSlotKey | null = relativePath[0];
  for (let i = 1; i < relativePath.length; i++) {
    if (!curr) return null;
    curr = CHILD_PARENTS_MAP[curr][relativePath[i]];
  }
  void ancestor;
  void fromChildGen;
  return curr;
}

/**
 * Calcula recursivamente toda a árvore de até 4 gerações (30 ancestrais)
 * reaproveitando registros existentes no catálogo e preservando textos quando
 * o ancestral ainda não possui cadastro próprio.
 */
export function resolveGenealogyFromCatalog(
  targetAnimalId: string | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawGenealogy: Record<string, any> | null | undefined,
  rawPedigree: unknown,
  catalogById: Map<string, CatalogAnimalNode>,
  catalogByRgd: Map<string, CatalogAnimalNode[]> = new Map(),
  catalogByName?: Map<string, CatalogAnimalNode[]>,
  maxGeneration: 2 | 4 = 4
): ResolvedGenealogyTree {
  const cachedByName = CATALOG_NAME_INDEX_CACHE.get(catalogById);
  const effectiveByName =
    catalogByName && catalogByName.size > 0
      ? catalogByName
      : cachedByName && cachedByName.size > 0
        ? cachedByName
        : buildNameIndexFromMap(catalogById);
  const direct = readDirectSlots(rawGenealogy, rawPedigree);
  const visitedIds = new Set<string>();
  if (targetAnimalId) visitedIds.add(targetAnimalId);

  // Cache dos slots diretos lidos de cada animal vinculado
  const directCache = new Map<string, ReturnType<typeof readDirectSlots>>();
  const getDirect = (animal: CatalogAnimalNode) => {
    let cached = directCache.get(animal.id);
    if (!cached) {
      cached = readDirectSlots(animal.genealogy, animal.pedigree);
      directCache.set(animal.id, cached);
    }
    return cached;
  };

  // Slots resolvidos incrementalmente em ordem de geração (1 -> 2 -> 3 -> 4)
  const resolved: Record<
    AncestorSlotKey,
    { name: string | null; rgd: string | null; animalId: string | null; conflict?: GenealogyConflict }
  > = {} as Record<
    AncestorSlotKey,
    { name: string | null; rgd: string | null; animalId: string | null; conflict?: GenealogyConflict }
  >;

  const conflicts: GenealogyConflict[] = [];

  // Mapa de caminhos para consultar ancestrais já vinculados em gerações inferiores.
  // Ex.: para preencher "paternalGGF1" (Gen 3), podemos consultar:
  //   1) parent imediato "paternalGrandfather" (path: ["father"])
  //   2) avô "father" (path: ["father", "father"])
  const getAncestralSourcesForSlot = (
    desc: SlotDescriptor
  ): Array<{ linkedAnimal: CatalogAnimalNode; slotOnAncestor: AncestorSlotKey }> => {
    const sources: Array<{ linkedAnimal: CatalogAnimalNode; slotOnAncestor: AncestorSlotKey }> = [];
    // Sobe a árvore a partir do descendente imediato do slot até a Gen 1
    let walker: AncestorSlotKey | null = desc.childKey;
    const relSteps: ("father" | "mother")[] = [desc.parentSide];

    while (walker) {
      const walkerResolved = resolved[walker];
      if (walkerResolved?.animalId) {
        const linkedAnimal = catalogById.get(walkerResolved.animalId);
        if (linkedAnimal) {
          const targetSlot = readAncestorOffsetSlot(linkedAnimal, 1, [...relSteps].reverse());
          if (targetSlot) {
            sources.push({ linkedAnimal, slotOnAncestor: targetSlot });
          }
        }
      }
      const walkerDesc = SLOT_BY_KEY.get(walker);
      if (!walkerDesc?.childKey) break;
      relSteps.push(walkerDesc.parentSide);
      walker = walkerDesc.childKey;
    }

    return sources;
  };

  for (const desc of SLOT_DESCRIPTORS) {
    const k = desc.key;
    if (desc.generation > maxGeneration) {
      resolved[k] = { name: null, rgd: null, animalId: null };
      continue;
    }
    const local = direct[k];

    // 1. Verifica se `local` tem correspondência direta no catálogo
    const localLinked = findUnambiguousCatalogMatch(
      local.animalId,
      local.name,
      local.rgd,
      desc.sex,
      targetAnimalId,
      catalogById,
      catalogByRgd,
      effectiveByName,
      visitedIds
    );

    const localCandidate = {
      animalId: localLinked?.id ?? null,
      name: localLinked?.name ? cleanText(localLinked.name) ?? local.name : local.name,
      rgd: localLinked?.rgd ? cleanText(localLinked.rgd) ?? local.rgd : local.rgd,
    };

    // 2. Consulta fontes upstream (pais/avós/bisavós vinculados em níveis inferiores)
    const upstreamSources = desc.generation > 1 ? getAncestralSourcesForSlot(desc) : [];
    let chosenUpstream: {
      animalId: string | null;
      name: string | null;
      rgd: string | null;
      sourceName: string;
    } | null = null;

    for (const src of upstreamSources) {
      const upRaw = getDirect(src.linkedAnimal)[src.slotOnAncestor];
      const upLinked = findUnambiguousCatalogMatch(
        upRaw.animalId,
        upRaw.name,
        upRaw.rgd,
        desc.sex,
        targetAnimalId,
        catalogById,
        catalogByRgd,
        effectiveByName,
        visitedIds
      );
      const upName = upLinked ? cleanText(upLinked.name) ?? upRaw.name : upRaw.name;
      const upRgd = upLinked ? cleanText(upLinked.rgd) ?? upRaw.rgd : upRaw.rgd;
      const upId = upLinked?.id ?? null;

      if (upName || upRgd || upId) {
        chosenUpstream = {
          animalId: upId,
          name: upName,
          rgd: upRgd,
          sourceName: src.linkedAnimal.name,
        };
        break; // A fonte vinculada mais próxima (ex.: pai imediato do nó) tem precedência
      }
    }

    // 3. Reconcilia dado local com dado herdado do catálogo
    const hasLocal = Boolean(local.name || local.rgd || localCandidate.animalId);
    let finalNode = { ...localCandidate };
    let slotConflict: GenealogyConflict | undefined;

    if (!hasLocal && chosenUpstream) {
      finalNode = {
        animalId: chosenUpstream.animalId,
        name: chosenUpstream.name,
        rgd: chosenUpstream.rgd,
      };
    } else if (hasLocal && chosenUpstream) {
      const same = isSameAncestorIdentity(localCandidate, chosenUpstream);
      if (same) {
        // Mesma identidade: enriquece com ID ou RGD caso faltasse no registro local
        finalNode = {
          animalId: localCandidate.animalId || chosenUpstream.animalId,
          name: chosenUpstream.name || localCandidate.name,
          rgd: chosenUpstream.rgd || localCandidate.rgd,
        };
      } else {
        // Conflito confirmado: preserva o dado já registrado e sinaliza para revisão
        slotConflict = {
          slot: k,
          slotLabel: desc.label,
          localName: local.name,
          localRgd: local.rgd,
          localAnimalId: localCandidate.animalId,
          linkedName: chosenUpstream.name,
          linkedRgd: chosenUpstream.rgd,
          linkedAnimalId: chosenUpstream.animalId,
          sourceAncestorName: chosenUpstream.sourceName,
        };
        conflicts.push(slotConflict);
      }
    }

    if (finalNode.animalId) {
      visitedIds.add(finalNode.animalId);
    }

    resolved[k] = {
      ...finalNode,
      ...(slotConflict ? { conflict: slotConflict } : {}),
    };
  }

  // Monta os objetos no formato esperado pelo web-admin, PostgreSQL e app
  const genealogyOut: Record<string, string | null> = {};
  const greatGrandparentsOut: Record<string, string | null> = {};
  const greatGreatGrandparentsOut: Record<string, string | null> = {};
  const ancestorLinksOut: AncestorLinks = {};
  const ancestorMetaOut = {} as Record<AncestorSlotKey, AncestorNodeMeta>;

  let ancestorCount = 0;
  let linkedCount = 0;

  for (const desc of SLOT_DESCRIPTORS) {
    const k = desc.key;
    const node = resolved[k];
    const hasText = Boolean(node.name || node.rgd);
    const status: AncestorStatus = node.animalId ? "linked" : hasText ? "textual" : "unknown";

    if (status !== "unknown") ancestorCount += 1;
    if (status === "linked" && node.animalId) {
      linkedCount += 1;
      ancestorLinksOut[k] = node.animalId;
    }

    if (desc.generation === 1 || desc.generation === 2) {
      genealogyOut[`${k}Name`] = node.name;
      genealogyOut[`${k}Rgd`] = node.rgd;
      genealogyOut[`${k}Id`] = node.animalId;
    } else if (desc.generation === 3) {
      greatGrandparentsOut[`${k}Name`] = node.name || "";
      greatGrandparentsOut[`${k}Rgd`] = node.rgd || "";
    } else {
      greatGreatGrandparentsOut[`${k}Name`] = node.name || "";
      greatGreatGrandparentsOut[`${k}Rgd`] = node.rgd || "";
    }

    ancestorMetaOut[k] = {
      status,
      animalId: node.animalId,
      name: node.name,
      rgd: node.rgd,
      ...(node.conflict ? { conflict: node.conflict } : {}),
    };
  }

  return {
    genealogy: genealogyOut,
    greatGrandparents: greatGrandparentsOut,
    greatGreatGrandparents: greatGreatGrandparentsOut,
    ancestorLinks: ancestorLinksOut,
    ancestorMeta: ancestorMetaOut,
    conflicts,
    ancestorCount,
    linkedCount,
  };
}

/**
 * Coleta os IDs de ancestrais vinculados de um animal do catálogo para travessia de ciclos.
 */
function getLinkedAncestorIdsOfNode(animal: CatalogAnimalNode): string[] {
  const direct = readDirectSlots(animal.genealogy, animal.pedigree);
  const ids = new Set<string>();
  for (const k of ANCESTOR_SLOT_KEYS) {
    const id = direct[k].animalId;
    if (id) ids.add(id);
  }
  return Array.from(ids);
}

/**
 * Impede auto-parentesco e relações genealógicas circulares (ex.: A -> B -> C -> A).
 */
export function detectCircularRelationship(
  subjectAnimalId: string | null | undefined,
  proposedAncestorIds: Array<string | null | undefined>,
  catalogById: Map<string, CatalogAnimalNode>
): CycleCheckResult {
  const cleanProposed = Array.from(
    new Set(proposedAncestorIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0))
  );

  if (cleanProposed.length === 0) {
    return { hasCycle: false, path: [] };
  }

  if (subjectAnimalId && cleanProposed.includes(subjectAnimalId)) {
    return {
      hasCycle: true,
      path: [subjectAnimalId, subjectAnimalId],
      message: "Um animal não pode ser cadastrado como seu próprio pai, mãe ou ancestral.",
    };
  }

  for (const startId of cleanProposed) {
    const activeStack = new Set<string>();
    const visited = new Set<string>();
    const stackPath: string[] = [];

    const dfs = (currentId: string): string[] | null => {
      if (subjectAnimalId && currentId === subjectAnimalId) {
        return [subjectAnimalId, ...stackPath, currentId];
      }
      if (activeStack.has(currentId)) {
        return [...stackPath, currentId];
      }
      if (visited.has(currentId)) return null;

      visited.add(currentId);
      activeStack.add(currentId);
      stackPath.push(currentId);

      const node = catalogById.get(currentId);
      if (node) {
        for (const parentId of getLinkedAncestorIdsOfNode(node)) {
          const cycle = dfs(parentId);
          if (cycle) return cycle;
        }
      }

      stackPath.pop();
      activeStack.delete(currentId);
      return null;
    };

    const cycle = dfs(startId);
    if (cycle) {
      const namedPath = cycle.map((id) => catalogById.get(id)?.name || id);
      return {
        hasCycle: true,
        path: cycle,
        message: `Relação genealógica circular detectada (${namedPath.join(" → ")}). Operação bloqueada para manter a integridade da linhagem.`,
      };
    }
  }

  return { hasCycle: false, path: [] };
}

/**
 * Valida ciclos e compatibilidade biológica de sexo para todos os ancestrais vinculados por ID.
 */
export function validateGenealogyIntegrity(
  subjectAnimalId: string | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawGenealogy: Record<string, any> | null | undefined,
  rawPedigree: unknown,
  catalogById: Map<string, CatalogAnimalNode>
): { valid: boolean; code?: "CIRCULAR_GENEALOGY" | "SEX_MISMATCH"; message?: string; cyclePath?: string[] } {
  const direct = readDirectSlots(rawGenealogy, rawPedigree);
  const proposedIds: string[] = [];

  for (const desc of SLOT_DESCRIPTORS) {
    const id = direct[desc.key].animalId;
    if (!id) continue;
    proposedIds.push(id);

    const linked = catalogById.get(id);
    if (linked) {
      const linkedSex = normalizeSex(linked.sex);
      if (linkedSex && linkedSex !== desc.sex) {
        return {
          valid: false,
          code: "SEX_MISMATCH",
          message: `Vínculo incompatível: "${linked.name}" está cadastrado(a) como ${linked.sex} e não pode ocupar a posição de ${desc.label}.`,
        };
      }
    }
  }

  const cycleResult = detectCircularRelationship(subjectAnimalId, proposedIds, catalogById);
  if (cycleResult.hasCycle) {
    return {
      valid: false,
      code: "CIRCULAR_GENEALOGY",
      message: cycleResult.message,
      cyclePath: cycleResult.path,
    };
  }

  return { valid: true };
}

/**
 * Enriquece um registro de animal bruto com a árvore resolvida de 4 gerações,
 * preservando compatibilidade com todas as propriedades originais da API e do app.
 */
export function enrichAnimalWithResolvedGenealogy<T extends CatalogAnimalNode>(
  animal: T,
  catalogById: Map<string, CatalogAnimalNode>,
  catalogByRgd: Map<string, CatalogAnimalNode[]>,
  options: { preserveResolvedInPedigree?: boolean; catalogByName?: Map<string, CatalogAnimalNode[]> } = {}
): T & { resolvedGenealogy?: ResolvedGenealogyTree } {
  const resolved = resolveGenealogyFromCatalog(
    animal.id,
    animal.genealogy,
    animal.pedigree,
    catalogById,
    catalogByRgd,
    options.catalogByName ?? CATALOG_NAME_INDEX_CACHE.get(catalogById)
  );

  const pedObj = readPedigree(animal.pedigree);
  const mergedPedigree = {
    ...pedObj,
    ...(Object.values(resolved.greatGrandparents).some(Boolean)
      ? { greatGrandparents: resolved.greatGrandparents }
      : {}),
    ...(Object.values(resolved.greatGreatGrandparents).some(Boolean)
      ? { greatGreatGrandparents: resolved.greatGreatGrandparents }
      : {}),
    ...(Object.keys(resolved.ancestorLinks).length > 0
      ? { ancestorLinks: resolved.ancestorLinks }
      : {}),
    ...(options.preserveResolvedInPedigree
      ? {
        ancestorMeta: resolved.ancestorMeta,
        genealogyConflicts: resolved.conflicts,
      }
      : {}),
  };

  const mergedGenealogy = animal.genealogy
    ? {
      ...animal.genealogy,
      ...resolved.genealogy,
    }
    : resolved.ancestorCount > 0
      ? {
        animalId: animal.id,
        source: "smart-sync",
        ...resolved.genealogy,
      }
      : animal.genealogy;

  return {
    ...animal,
    genealogy: mergedGenealogy,
    pedigree:
      typeof animal.pedigree === "string"
        ? JSON.stringify(mergedPedigree)
        : mergedPedigree,
    resolvedGenealogy: resolved,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchCatalogIndexFromDb(db: any) {
  const rows: CatalogAnimalNode[] = await db.animal.findMany({
    select: {
      id: true,
      name: true,
      alternativeName: true,
      rgd: true,
      sex: true,
      category: true,
      lineage: true,
      breeder: true,
      birthDate: true,
      imageUrl: true,
      pedigree: true,
      genealogy: {
        select: {
          fatherName: true,
          fatherRgd: true,
          fatherId: true,
          motherName: true,
          motherRgd: true,
          motherId: true,
          paternalGrandfatherName: true,
          paternalGrandfatherRgd: true,
          paternalGrandfatherId: true,
          paternalGrandmotherName: true,
          paternalGrandmotherRgd: true,
          paternalGrandmotherId: true,
          maternalGrandfatherName: true,
          maternalGrandfatherRgd: true,
          maternalGrandfatherId: true,
          maternalGrandmotherName: true,
          maternalGrandmotherRgd: true,
          maternalGrandmotherId: true,
          source: true,
        },
      },
    },
  });
  return buildCatalogIndex(rows);
}

/**
 * Sincroniza vínculos em `AnimalRelationship` para o animal recém-salvo
 * e propaga atualizações genealógicas para todos os descendentes que o referenciam.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function syncAnimalRelationshipsAndDescendants(tx: any, savedAnimalId: string) {
  const { byId, byRgd, byName } = await fetchCatalogIndexFromDb(tx);
  const savedAnimal = byId.get(savedAnimalId);
  if (!savedAnimal) return;

  // 1. Mantém tabela AnimalRelationship sincronizada com pai/mãe diretos de `savedAnimal`
  const direct = readDirectSlots(savedAnimal.genealogy, savedAnimal.pedigree);
  if (tx.animalRelationship?.deleteMany) {
    await tx.animalRelationship.deleteMany({
      where: { childAnimalId: savedAnimalId },
    });

    const parentLinks: Array<{ parentAnimalId: string; relationshipType: string }> = [];
    if (direct.father.animalId && byId.has(direct.father.animalId)) {
      parentLinks.push({ parentAnimalId: direct.father.animalId, relationshipType: "father" });
    }
    if (direct.mother.animalId && byId.has(direct.mother.animalId)) {
      parentLinks.push({ parentAnimalId: direct.mother.animalId, relationshipType: "mother" });
    }
    for (const link of parentLinks) {
      if (!tx.animalRelationship?.upsert) continue;
      await tx.animalRelationship.upsert({
        where: {
          parentAnimalId_childAnimalId: {
            parentAnimalId: link.parentAnimalId,
            childAnimalId: savedAnimalId,
          },
        },
        create: {
          parentAnimalId: link.parentAnimalId,
          childAnimalId: savedAnimalId,
          relationshipType: link.relationshipType,
        },
        update: {
          relationshipType: link.relationshipType,
        },
      });
    }
  }

  // 2. Localiza descendentes até 4 gerações abaixo e calcula todas as atualizações em memória
  // (para que leituras diretas via Supabase RPC ou API sempre reflitam novos ancestrais)
  const queue: string[] = [savedAnimalId];
  const processed = new Set<string>([savedAnimalId]);
  const pendingWrites: Array<{
    animalId: string;
    nextPedStr: string;
    pedChanged: boolean;
    genealogyChanged: boolean;
    source: string;
    resolvedGenealogy: ResolvedGenealogyTree["genealogy"];
  }> = [];

  const GEN_COMPARE_KEYS = [
    "fatherName",
    "fatherRgd",
    "fatherId",
    "motherName",
    "motherRgd",
    "motherId",
    "paternalGrandfatherName",
    "paternalGrandfatherRgd",
    "paternalGrandfatherId",
    "paternalGrandmotherName",
    "paternalGrandmotherRgd",
    "paternalGrandmotherId",
    "maternalGrandfatherName",
    "maternalGrandfatherRgd",
    "maternalGrandfatherId",
    "maternalGrandmotherName",
    "maternalGrandmotherRgd",
    "maternalGrandmotherId",
  ] as const;

  while (queue.length > 0) {
    const ancestorId = queue.shift()!;
    const ancestorNode = byId.get(ancestorId);
    const ancestorNormRgd = normalizeRgdKey(ancestorNode?.rgd);
    const ancestorSex = normalizeSex(ancestorNode?.sex);
    const ancestorNameVariants = ancestorNode
      ? new Set([
        ...getAnimalNameLookupVariants(ancestorNode.name),
        ...getAnimalNameLookupVariants(ancestorNode.alternativeName),
      ])
      : new Set<string>();

    for (const candidate of byId.values()) {
      if (processed.has(candidate.id)) continue;

      const candDirect = readDirectSlots(candidate.genealogy, candidate.pedigree);
      const referencesAncestor = ANCESTOR_SLOT_KEYS.some((k) => {
        const slotVal = candDirect[k];
        if (slotVal.animalId === ancestorId) return true;
        if (slotVal.animalId) return false;
        if (!ancestorNode) return false;
        const slotDesc = SLOT_BY_KEY.get(k);
        if (slotDesc && ancestorSex !== null && slotDesc.sex !== ancestorSex) return false;
        if (ancestorNormRgd && normalizeRgdKey(slotVal.rgd) === ancestorNormRgd) {
          return true;
        }
        if (!normalizeRgdKey(slotVal.rgd) && slotVal.name) {
          const normSlotName = normalizeName(slotVal.name);
          if (ancestorNameVariants.has(normSlotName)) {
            const nameBucket = byName.get(normSlotName) || [];
            const compatible = nameBucket.filter(
              (n) => !slotDesc || normalizeSex(n.sex) === null || normalizeSex(n.sex) === slotDesc.sex
            );
            if (compatible.length === 1 && compatible[0].id === ancestorId) {
              return true;
            }
          }
        }
        return false;
      });
      if (!referencesAncestor) continue;

      processed.add(candidate.id);
      queue.push(candidate.id);

      const resolved = resolveGenealogyFromCatalog(
        candidate.id,
        candidate.genealogy,
        candidate.pedigree,
        byId,
        byRgd,
        byName
      );

      const pedObj = readPedigree(candidate.pedigree);
      const updatedPed = {
        ...pedObj,
        ...(Object.values(resolved.greatGrandparents).some(Boolean)
          ? { greatGrandparents: resolved.greatGrandparents }
          : {}),
        ...(Object.values(resolved.greatGreatGrandparents).some(Boolean)
          ? { greatGreatGrandparents: resolved.greatGreatGrandparents }
          : {}),
        ...(Object.keys(resolved.ancestorLinks).length > 0
          ? { ancestorLinks: resolved.ancestorLinks }
          : {}),
      };

      const prevPedStr =
        typeof candidate.pedigree === "string"
          ? candidate.pedigree
          : JSON.stringify(pedObj);
      const nextPedStr = JSON.stringify(updatedPed);
      const pedChanged = nextPedStr !== prevPedStr;

      const prevGen = candidate.genealogy || {};
      const genealogyChanged =
        !candidate.genealogy ||
        GEN_COMPARE_KEYS.some((k) => (prevGen[k] ?? null) !== (resolved.genealogy[k] ?? null));

      if (pedChanged || genealogyChanged) {
        pendingWrites.push({
          animalId: candidate.id,
          nextPedStr,
          pedChanged,
          genealogyChanged,
          source: candidate.genealogy?.source || "smart-sync",
          resolvedGenealogy: resolved.genealogy,
        });
      }

      // Atualiza o objeto em memória para propagar em cascata aos netos/bisnetos no mesmo loop BFS
      candidate.pedigree = updatedPed;
      candidate.genealogy = { ...candidate.genealogy, ...resolved.genealogy };
    }
  }

  // 3. Persiste apenas os descendentes alterados em lotes paralelos (evita gargalo sequencial)
  const BATCH_SIZE = 8;
  for (let i = 0; i < pendingWrites.length; i += BATCH_SIZE) {
    const batch = pendingWrites.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (item) => {
        if (item.pedChanged) {
          await tx.animal.update({
            where: { id: item.animalId },
            data: { pedigree: item.nextPedStr },
          });
        }
        if (item.genealogyChanged) {
          await tx.animalGenealogy.upsert({
            where: { animalId: item.animalId },
            create: {
              animalId: item.animalId,
              fatherName: item.resolvedGenealogy.fatherName,
              fatherRgd: item.resolvedGenealogy.fatherRgd,
              fatherId: item.resolvedGenealogy.fatherId,
              motherName: item.resolvedGenealogy.motherName,
              motherRgd: item.resolvedGenealogy.motherRgd,
              motherId: item.resolvedGenealogy.motherId,
              paternalGrandfatherName: item.resolvedGenealogy.paternalGrandfatherName,
              paternalGrandfatherRgd: item.resolvedGenealogy.paternalGrandfatherRgd,
              paternalGrandfatherId: item.resolvedGenealogy.paternalGrandfatherId,
              paternalGrandmotherName: item.resolvedGenealogy.paternalGrandmotherName,
              paternalGrandmotherRgd: item.resolvedGenealogy.paternalGrandmotherRgd,
              paternalGrandmotherId: item.resolvedGenealogy.paternalGrandmotherId,
              maternalGrandfatherName: item.resolvedGenealogy.maternalGrandfatherName,
              maternalGrandfatherRgd: item.resolvedGenealogy.maternalGrandfatherRgd,
              maternalGrandfatherId: item.resolvedGenealogy.maternalGrandfatherId,
              maternalGrandmotherName: item.resolvedGenealogy.maternalGrandmotherName,
              maternalGrandmotherRgd: item.resolvedGenealogy.maternalGrandmotherRgd,
              maternalGrandmotherId: item.resolvedGenealogy.maternalGrandmotherId,
              source: item.source,
            },
            update: {
              fatherName: item.resolvedGenealogy.fatherName,
              fatherRgd: item.resolvedGenealogy.fatherRgd,
              fatherId: item.resolvedGenealogy.fatherId,
              motherName: item.resolvedGenealogy.motherName,
              motherRgd: item.resolvedGenealogy.motherRgd,
              motherId: item.resolvedGenealogy.motherId,
              paternalGrandfatherName: item.resolvedGenealogy.paternalGrandfatherName,
              paternalGrandfatherRgd: item.resolvedGenealogy.paternalGrandfatherRgd,
              paternalGrandfatherId: item.resolvedGenealogy.paternalGrandfatherId,
              paternalGrandmotherName: item.resolvedGenealogy.paternalGrandmotherName,
              paternalGrandmotherRgd: item.resolvedGenealogy.paternalGrandmotherRgd,
              paternalGrandmotherId: item.resolvedGenealogy.paternalGrandmotherId,
              maternalGrandfatherName: item.resolvedGenealogy.maternalGrandfatherName,
              maternalGrandfatherRgd: item.resolvedGenealogy.maternalGrandfatherRgd,
              maternalGrandfatherId: item.resolvedGenealogy.maternalGrandfatherId,
              maternalGrandmotherName: item.resolvedGenealogy.maternalGrandmotherName,
              maternalGrandmotherRgd: item.resolvedGenealogy.maternalGrandmotherRgd,
              maternalGrandmotherId: item.resolvedGenealogy.maternalGrandmotherId,
            },
          });
        }
      })
    );
  }
}

/**
 * Dado um slot escolhido no formulário (ex.: "father", "paternalGrandfather" ou "paternalGGF1"),
 * mapeia cada ancestral da árvore do animal selecionado para o slot correspondente do animal principal.
 */
export function getSubtreeSlotMapping(
  targetSlot: AncestorSlotKey
): Array<{
  sourceSlotOnAncestor: AncestorSlotKey;
  destSlotOnSubject: AncestorSlotKey;
  destLabel: string;
  destGeneration: 1 | 2 | 3 | 4;
}> {
  const result: Array<{
    sourceSlotOnAncestor: AncestorSlotKey;
    destSlotOnSubject: AncestorSlotKey;
    destLabel: string;
    destGeneration: 1 | 2 | 3 | 4;
  }> = [];

  const walk = (srcSlot: AncestorSlotKey, destSlot: AncestorSlotKey) => {
    const desc = SLOT_BY_KEY.get(destSlot)!;
    result.push({
      sourceSlotOnAncestor: srcSlot,
      destSlotOnSubject: destSlot,
      destLabel: desc.label,
      destGeneration: desc.generation,
    });
    const srcParents = CHILD_PARENTS_MAP[srcSlot];
    const destParents = CHILD_PARENTS_MAP[destSlot];
    if (srcParents.father && destParents.father) {
      walk(srcParents.father, destParents.father);
    }
    if (srcParents.mother && destParents.mother) {
      walk(srcParents.mother, destParents.mother);
    }
  };

  const destParents = CHILD_PARENTS_MAP[targetSlot];
  if (destParents.father) walk("father", destParents.father);
  if (destParents.mother) walk("mother", destParents.mother);
  return result;
}

export const VIRTUAL_ANCESTOR_PREFIX = "ancestral~";

export interface VirtualAncestorPayload {
  name: string;
  rgd: string | null;
  sex: "M" | "F";
  slot?: AncestorSlotKey;
  childId?: string | null;
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64UrlUtf8(token: string): string {
  let b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Gera um identificador URL-safe para qualquer ancestral textual na árvore genealógica,
 * permitindo navegação direta para sua ficha genealógica mesmo antes de possuir cadastro próprio.
 */
export function buildVirtualAncestorId(params: {
  name?: string | null;
  rgd?: string | null;
  sex: "M" | "F";
  slot?: AncestorSlotKey;
  childId?: string | null;
}): string {
  const compact: Record<string, string> = {
    n: (params.name || "").trim() || "SEM IDENTIFICAÇÃO",
    s: params.sex === "F" ? "F" : "M",
  };
  const rgd = cleanText(params.rgd);
  if (rgd) compact.r = rgd;
  if (params.slot) compact.sl = params.slot;
  if (params.childId && params.childId.trim()) compact.c = params.childId.trim();
  return `${VIRTUAL_ANCESTOR_PREFIX}${encodeBase64UrlUtf8(JSON.stringify(compact))}`;
}

export function parseVirtualAncestorId(rawId: string | null | undefined): VirtualAncestorPayload | null {
  if (typeof rawId !== "string") return null;
  let trimmed = rawId.trim();
  if (!trimmed.startsWith(VIRTUAL_ANCESTOR_PREFIX)) {
    try {
      trimmed = decodeURIComponent(trimmed);
    } catch {
      return null;
    }
  }
  if (!trimmed.startsWith(VIRTUAL_ANCESTOR_PREFIX)) return null;
  const body = trimmed.slice(VIRTUAL_ANCESTOR_PREFIX.length);
  if (!body) return null;

  try {
    const parsed = JSON.parse(decodeBase64UrlUtf8(body)) as Record<string, unknown>;
    const name = typeof parsed.n === "string" && parsed.n.trim() ? parsed.n.trim() : null;
    if (!name) return null;
    const rgd = cleanText(parsed.r);
    const sex: "M" | "F" = parsed.s === "F" ? "F" : "M";
    const slotRaw = typeof parsed.sl === "string" ? parsed.sl : undefined;
    const slot = slotRaw && SLOT_BY_KEY.has(slotRaw as AncestorSlotKey) ? (slotRaw as AncestorSlotKey) : undefined;
    const childId = typeof parsed.c === "string" && parsed.c.trim() ? parsed.c.trim() : null;
    return { name, rgd, sex, slot, childId };
  } catch {
    return null;
  }
}

export function findCatalogAnimalForVirtualAncestor(
  payload: VirtualAncestorPayload,
  catalogById: Map<string, CatalogAnimalNode>,
  catalogByRgd: Map<string, CatalogAnimalNode[]>,
  catalogByName: Map<string, CatalogAnimalNode[]>
): CatalogAnimalNode | null {
  return findUnambiguousCatalogMatch(
    null,
    payload.name,
    payload.rgd,
    payload.sex,
    payload.childId,
    catalogById,
    catalogByRgd,
    catalogByName,
    new Set()
  );
}

/**
 * Extrai a subárvore genealógica pertencente a um ancestral específico (ex.: avô ou mãe)
 * a partir do registro de um descendente cadastrado no acervo.
 */
export function extractAncestorSubtreeFromChild(
  childAnimal: CatalogAnimalNode,
  targetSlot: AncestorSlotKey,
  catalogById: Map<string, CatalogAnimalNode> = new Map(),
  catalogByRgd: Map<string, CatalogAnimalNode[]> = new Map(),
  catalogByName?: Map<string, CatalogAnimalNode[]>
): {
  genealogy: Record<string, string | null>;
  pedigree: Record<string, unknown>;
} {
  const childResolved = resolveGenealogyFromCatalog(
    childAnimal.id,
    childAnimal.genealogy,
    childAnimal.pedigree,
    catalogById,
    catalogByRgd,
    catalogByName
  );

  const genealogyOut: Record<string, string | null> = {};
  const greatGrandparentsOut: Record<string, string> = {};
  const greatGreatGrandparentsOut: Record<string, string> = {};
  const ancestorLinksOut: AncestorLinks = {};

  for (const mapping of getSubtreeSlotMapping(targetSlot)) {
    const meta = childResolved.ancestorMeta[mapping.destSlotOnSubject];
    if (!meta || meta.status === "unknown") continue;

    const srcKey = mapping.sourceSlotOnAncestor;
    const srcDesc = SLOT_BY_KEY.get(srcKey);
    if (!srcDesc) continue;

    if (meta.animalId) {
      ancestorLinksOut[srcKey] = meta.animalId;
    }

    if (srcDesc.generation === 1 || srcDesc.generation === 2) {
      genealogyOut[`${srcKey}Name`] = meta.name;
      genealogyOut[`${srcKey}Rgd`] = meta.rgd;
      genealogyOut[`${srcKey}Id`] = meta.animalId;
    } else if (srcDesc.generation === 3) {
      greatGrandparentsOut[`${srcKey}Name`] = meta.name || "";
      greatGrandparentsOut[`${srcKey}Rgd`] = meta.rgd || "";
    } else {
      greatGreatGrandparentsOut[`${srcKey}Name`] = meta.name || "";
      greatGreatGrandparentsOut[`${srcKey}Rgd`] = meta.rgd || "";
    }
  }

  return {
    genealogy: genealogyOut,
    pedigree: {
      greatGrandparents: greatGrandparentsOut,
      greatGreatGrandparents: greatGreatGrandparentsOut,
      ancestorLinks: ancestorLinksOut,
    },
  };
}

export function findDescendantsForAncestor(
  target: { id?: string | null; name: string; rgd?: string | null; sex?: string | null },
  catalogById: Map<string, CatalogAnimalNode>,
  catalogByRgd: Map<string, CatalogAnimalNode[]>,
  catalogByName: Map<string, CatalogAnimalNode[]>
): Array<{ animal: CatalogAnimalNode; slotLabel: string; slotKey: AncestorSlotKey }> {
  const normTargetName = normalizeName(target.name);
  const normTargetRgd = normalizeRgdKey(target.rgd);
  const results: Array<{ animal: CatalogAnimalNode; slotLabel: string; slotKey: AncestorSlotKey }> = [];

  for (const candidate of catalogById.values()) {
    if (target.id && candidate.id === target.id) continue;
    const resolved = resolveGenealogyFromCatalog(
      candidate.id,
      candidate.genealogy,
      candidate.pedigree,
      catalogById,
      catalogByRgd,
      catalogByName
    );
    for (const desc of SLOT_DESCRIPTORS) {
      const meta = resolved.ancestorMeta[desc.key];
      if (!meta || meta.status === "unknown") continue;

      const matchedById = Boolean(target.id && meta.animalId === target.id);
      const matchedByRgd = Boolean(normTargetRgd && normalizeRgdKey(meta.rgd) === normTargetRgd);
      const matchedByName = Boolean(
        !normTargetRgd &&
        normTargetName &&
        normalizeName(meta.name) === normTargetName &&
        (!target.sex || normalizeSex(target.sex) === desc.sex)
      );

      if (matchedById || matchedByRgd || matchedByName) {
        results.push({ animal: candidate, slotLabel: desc.label, slotKey: desc.key });
        break;
      }
    }
  }

  return results;
}


