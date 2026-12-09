/** Shared, browser-safe contracts. SOAP implementation lives in services/abcz. */
export interface ABCZAnimal {
  externalId: string | null;
  name: string | null;
  rgd: string | null;
  rgn: string | null;
  serieAlfa: string | null;
  race: string | null;
  bloodGrade: string | null;
  sex: string | null;
  birthDate: string | null;
}

export interface AncestorData extends ABCZAnimal {
  father: AncestorData | null;
  mother: AncestorData | null;
}

export interface GenealogyRecord {
  animal: ABCZAnimal;
  father: AncestorData | null;
  mother: AncestorData | null;
  paternalGrandfather: AncestorData | null;
  paternalGrandmother: AncestorData | null;
  maternalGrandfather: AncestorData | null;
  maternalGrandmother: AncestorData | null;
  source: "ABCZ";
  updatedAt: string;
}

export type GenealogyQuery =
  | { mode: "rgd"; rgd: string; race: string; bloodGrade: string; sex: "M" | "F" }
  | { mode: "sui"; serieAlfa: string; rgn: string };

export interface GenealogyCandidate { genealogy: GenealogyRecord; importToken: string }
export const ancestorRoles = ["father", "mother", "paternalGrandfather", "paternalGrandmother", "maternalGrandfather", "maternalGrandmother"] as const;
export type AncestorRole = typeof ancestorRoles[number];
export type GenealogyFields = Partial<
  Record<`${AncestorRole}Name` | `${AncestorRole}Rgd` | `${AncestorRole}Id`, string | null>
> & { source?: string | null };
export interface ABCZSnapshot {
  version: 1;
  genealogy: GenealogyRecord;
  fieldSources: Record<string, "ABCZ" | "manual">;
  status: "confirmed";
}

export function normalizeIdentifier(value: string): string { return value.trim().toUpperCase().replace(/\s+/g, ""); }

export function flatGenealogy(record: GenealogyRecord): GenealogyFields {
  const fields: GenealogyFields = {};
  for (const role of ancestorRoles) {
    fields[`${role}Name`] = record[role]?.name ?? null;
    fields[`${role}Rgd`] = record[role]?.rgd ?? null;
  }
  return fields;
}

export function genealogyFieldSources(fields: GenealogyFields, record: GenealogyRecord): ABCZSnapshot["fieldSources"] {
  const official = flatGenealogy(record);
  const result: ABCZSnapshot["fieldSources"] = {};
  for (const role of ancestorRoles) for (const suffix of ["Name", "Rgd"] as const) {
    const key = `${role}${suffix}` as const;
    const actual = fields[key]?.trim();
    const expected = official[key]?.trim();
    if (actual) result[key] = expected && (suffix === "Rgd" ? normalizeIdentifier(actual) === normalizeIdentifier(expected) : actual === expected) ? "ABCZ" : "manual";
  }
  return result;
}

/** Merge whole relatives, never pair a preserved manual name with a new animal's RGD. */
export function mergeGenealogy<T extends GenealogyFields>(current: T, record: GenealogyRecord, replace: boolean): T {
  const result = { ...current };
  for (const role of ancestorRoles) {
    const node = record[role];
    if (!node) continue;
    const nameKey = `${role}Name` as const;
    const rgdKey = `${role}Rgd` as const;
    const occupied = Boolean(current[nameKey] || current[rgdKey]);
    if (occupied && !replace) continue;
    if (node.name) result[nameKey] = node.name;
    if (node.rgd) result[rgdKey] = node.rgd;
    if (occupied && replace) {
      const changed = (node.name && current[nameKey] && node.name !== current[nameKey]) ||
        (node.rgd && current[rgdKey] && normalizeIdentifier(node.rgd) !== normalizeIdentifier(current[rgdKey]!));
      if (changed) { result[nameKey] = node.name ?? ""; result[rgdKey] = node.rgd ?? ""; }
    }
  }
  result.source = "ABCZ / manual";
  return result;
}

export function readPedigree(value: unknown): Record<string, unknown> {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

export function readABCZSnapshot(value: unknown): ABCZSnapshot | undefined {
  const snapshot = readPedigree(value).abcz as ABCZSnapshot | undefined;
  return snapshot?.version === 1 && snapshot.genealogy?.animal && snapshot.fieldSources ? snapshot : undefined;
}
