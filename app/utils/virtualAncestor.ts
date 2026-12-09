export const VIRTUAL_ANCESTOR_PREFIX = 'ancestral~';

export type AncestorSlotKey =
  | 'father'
  | 'mother'
  | 'paternalGrandfather'
  | 'paternalGrandmother'
  | 'maternalGrandfather'
  | 'maternalGrandmother'
  | 'paternalGGF1'
  | 'paternalGGM1'
  | 'paternalGGF2'
  | 'paternalGGM2'
  | 'maternalGGF1'
  | 'maternalGGM1'
  | 'maternalGGF2'
  | 'maternalGGM2'
  | 'paternalGGGF1'
  | 'paternalGGGM1'
  | 'paternalGGGF2'
  | 'paternalGGGM2'
  | 'paternalGGGF3'
  | 'paternalGGGM3'
  | 'paternalGGGF4'
  | 'paternalGGGM4'
  | 'maternalGGGF1'
  | 'maternalGGGM1'
  | 'maternalGGGF2'
  | 'maternalGGGM2'
  | 'maternalGGGF3'
  | 'maternalGGGM3'
  | 'maternalGGGF4'
  | 'maternalGGGM4';

interface SlotDescriptor {
  key: AncestorSlotKey;
  generation: 1 | 2 | 3 | 4;
  childKey: AncestorSlotKey | null;
  parentSide: 'father' | 'mother';
  abczPath: readonly string[];
}

const SLOT_DESCRIPTORS: readonly SlotDescriptor[] = [
  { key: 'father', generation: 1, childKey: null, parentSide: 'father', abczPath: ['father'] },
  { key: 'mother', generation: 1, childKey: null, parentSide: 'mother', abczPath: ['mother'] },
  { key: 'paternalGrandfather', generation: 2, childKey: 'father', parentSide: 'father', abczPath: ['father', 'father'] },
  { key: 'paternalGrandmother', generation: 2, childKey: 'father', parentSide: 'mother', abczPath: ['father', 'mother'] },
  { key: 'maternalGrandfather', generation: 2, childKey: 'mother', parentSide: 'father', abczPath: ['mother', 'father'] },
  { key: 'maternalGrandmother', generation: 2, childKey: 'mother', parentSide: 'mother', abczPath: ['mother', 'mother'] },
  { key: 'paternalGGF1', generation: 3, childKey: 'paternalGrandfather', parentSide: 'father', abczPath: ['paternalGrandfather', 'father'] },
  { key: 'paternalGGM1', generation: 3, childKey: 'paternalGrandfather', parentSide: 'mother', abczPath: ['paternalGrandfather', 'mother'] },
  { key: 'paternalGGF2', generation: 3, childKey: 'paternalGrandmother', parentSide: 'father', abczPath: ['paternalGrandmother', 'father'] },
  { key: 'paternalGGM2', generation: 3, childKey: 'paternalGrandmother', parentSide: 'mother', abczPath: ['paternalGrandmother', 'mother'] },
  { key: 'maternalGGF1', generation: 3, childKey: 'maternalGrandfather', parentSide: 'father', abczPath: ['maternalGrandfather', 'father'] },
  { key: 'maternalGGM1', generation: 3, childKey: 'maternalGrandfather', parentSide: 'mother', abczPath: ['maternalGrandfather', 'mother'] },
  { key: 'maternalGGF2', generation: 3, childKey: 'maternalGrandmother', parentSide: 'father', abczPath: ['maternalGrandmother', 'father'] },
  { key: 'maternalGGM2', generation: 3, childKey: 'maternalGrandmother', parentSide: 'mother', abczPath: ['maternalGrandmother', 'mother'] },
  { key: 'paternalGGGF1', generation: 4, childKey: 'paternalGGF1', parentSide: 'father', abczPath: ['paternalGrandfather', 'father', 'father'] },
  { key: 'paternalGGGM1', generation: 4, childKey: 'paternalGGF1', parentSide: 'mother', abczPath: ['paternalGrandfather', 'father', 'mother'] },
  { key: 'paternalGGGF2', generation: 4, childKey: 'paternalGGM1', parentSide: 'father', abczPath: ['paternalGrandfather', 'mother', 'father'] },
  { key: 'paternalGGGM2', generation: 4, childKey: 'paternalGGM1', parentSide: 'mother', abczPath: ['paternalGrandfather', 'mother', 'mother'] },
  { key: 'paternalGGGF3', generation: 4, childKey: 'paternalGGF2', parentSide: 'father', abczPath: ['paternalGrandmother', 'father', 'father'] },
  { key: 'paternalGGGM3', generation: 4, childKey: 'paternalGGF2', parentSide: 'mother', abczPath: ['paternalGrandmother', 'father', 'mother'] },
  { key: 'paternalGGGF4', generation: 4, childKey: 'paternalGGM2', parentSide: 'father', abczPath: ['paternalGrandmother', 'mother', 'father'] },
  { key: 'paternalGGGM4', generation: 4, childKey: 'paternalGGM2', parentSide: 'mother', abczPath: ['paternalGrandmother', 'mother', 'mother'] },
  { key: 'maternalGGGF1', generation: 4, childKey: 'maternalGGF1', parentSide: 'father', abczPath: ['maternalGrandfather', 'father', 'father'] },
  { key: 'maternalGGGM1', generation: 4, childKey: 'maternalGGF1', parentSide: 'mother', abczPath: ['maternalGrandfather', 'father', 'mother'] },
  { key: 'maternalGGGF2', generation: 4, childKey: 'maternalGGM1', parentSide: 'father', abczPath: ['maternalGrandfather', 'mother', 'father'] },
  { key: 'maternalGGGM2', generation: 4, childKey: 'maternalGGM1', parentSide: 'mother', abczPath: ['maternalGrandfather', 'mother', 'mother'] },
  { key: 'maternalGGGF3', generation: 4, childKey: 'maternalGGF2', parentSide: 'father', abczPath: ['maternalGrandmother', 'father', 'father'] },
  { key: 'maternalGGGM3', generation: 4, childKey: 'maternalGGF2', parentSide: 'mother', abczPath: ['maternalGrandmother', 'father', 'mother'] },
  { key: 'maternalGGGF4', generation: 4, childKey: 'maternalGGM2', parentSide: 'father', abczPath: ['maternalGrandmother', 'mother', 'father'] },
  { key: 'maternalGGGM4', generation: 4, childKey: 'maternalGGM2', parentSide: 'mother', abczPath: ['maternalGrandmother', 'mother', 'mother'] },
];

const SLOT_BY_KEY = new Map<AncestorSlotKey, SlotDescriptor>(
  SLOT_DESCRIPTORS.map((d) => [d.key, d])
);

const CHILD_PARENTS_MAP = (() => {
  const map = {} as Record<AncestorSlotKey, { father: AncestorSlotKey | null; mother: AncestorSlotKey | null }>;
  for (const d of SLOT_DESCRIPTORS) {
    map[d.key] = { father: null, mother: null };
  }
  for (const d of SLOT_DESCRIPTORS) {
    if (d.childKey) map[d.childKey][d.parentSide] = d.key;
  }
  return map;
})();

export interface VirtualAncestorPayload {
  name: string;
  rgd: string | null;
  sex: 'M' | 'F';
  slot?: AncestorSlotKey;
  childId?: string | null;
}

const PLACEHOLDER_TOKENS = new Set([
  '',
  '-',
  'ND',
  'NI',
  'PO',
  'OM',
  'IMP',
  'POI',
  'IMPORTADO',
  'IMPORTADA',
  'INDIA',
  'NAOINFORMADO',
  'NAO INFORMADO',
]);

export function normalizeComparableName(val?: string | null): string {
  if (!val) return '';
  return val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

export function normalizeRgdComparable(rgd?: string | null): string {
  if (!rgd) return '';
  const cleaned = rgd
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s*-\s*PO$/i, '')
    .replace(/[^A-Z0-9]/gi, '')
    .toUpperCase();
  return PLACEHOLDER_TOKENS.has(cleaned) ? '' : cleaned;
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64UrlUtf8(token: string): string {
  let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildVirtualAncestorId(params: {
  name?: string | null;
  rgd?: string | null;
  sex: 'M' | 'F';
  slot?: AncestorSlotKey;
  childId?: string | null;
}): string {
  const compact: Record<string, string> = {
    n: (params.name || '').trim() || 'SEM IDENTIFICAÇÃO',
    s: params.sex === 'F' ? 'F' : 'M',
  };
  if (params.rgd && params.rgd.trim()) compact.r = params.rgd.trim();
  if (params.slot) compact.sl = params.slot;
  if (params.childId && params.childId.trim()) compact.c = params.childId.trim();
  return `${VIRTUAL_ANCESTOR_PREFIX}${encodeBase64UrlUtf8(JSON.stringify(compact))}`;
}

export function parseVirtualAncestorId(rawId: string | null | undefined): VirtualAncestorPayload | null {
  if (typeof rawId !== 'string') return null;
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
    const name = typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n.trim() : null;
    if (!name) return null;
    const rgd = typeof parsed.r === 'string' && parsed.r.trim() ? parsed.r.trim() : null;
    const sex: 'M' | 'F' = parsed.s === 'F' ? 'F' : 'M';
    const slotRaw = typeof parsed.sl === 'string' ? parsed.sl : undefined;
    const slot = slotRaw && SLOT_BY_KEY.has(slotRaw as AncestorSlotKey) ? (slotRaw as AncestorSlotKey) : undefined;
    const childId = typeof parsed.c === 'string' && parsed.c.trim() ? parsed.c.trim() : null;
    return { name, rgd, sex, slot, childId };
  } catch {
    return null;
  }
}

function readSlotFromAnimal(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  animal: any,
  slot: AncestorSlotKey
): { name: string | null; rgd: string | null; animalId: string | null } {
  const desc = SLOT_BY_KEY.get(slot);
  if (!desc || !animal) return { name: null, rgd: null, animalId: null };

  const ped =
    typeof animal.pedigree === 'string'
      ? (() => {
          try {
            return JSON.parse(animal.pedigree);
          } catch {
            return {};
          }
        })()
      : animal.pedigree || {};

  const links = (ped.ancestorLinks && typeof ped.ancestorLinks === 'object' ? ped.ancestorLinks : {}) as Record<string, unknown>;
  const meta = (ped.ancestorMeta && typeof ped.ancestorMeta === 'object' ? ped.ancestorMeta[slot] : null) as
    | { name?: string | null; rgd?: string | null; animalId?: string | null }
    | null;

  let abczNode = ped.abcz?.genealogy?.[desc.abczPath[0]];
  for (let i = 1; i < desc.abczPath.length; i++) {
    abczNode = abczNode?.[desc.abczPath[i]];
  }

  let name: string | null = meta?.name || null;
  let rgd: string | null = meta?.rgd || null;
  let animalId: string | null =
    (typeof links[slot] === 'string' && links[slot] ? (links[slot] as string) : null) ||
    meta?.animalId ||
    null;

  if (desc.generation === 1 || desc.generation === 2) {
    const g = animal.genealogy || {};
    name = name || g[`${slot}Name`] || abczNode?.name || null;
    rgd = rgd || g[`${slot}Rgd`] || abczNode?.rgd || null;
    animalId = animalId || g[`${slot}Id`] || null;
  } else if (desc.generation === 3) {
    const ggp = ped.greatGrandparents || {};
    name = name || ggp[`${slot}Name`] || abczNode?.name || null;
    rgd = rgd || ggp[`${slot}Rgd`] || abczNode?.rgd || null;
  } else {
    const gggp = ped.greatGreatGrandparents || ped.fourthGeneration || {};
    name = name || gggp[`${slot}Name`] || abczNode?.name || null;
    rgd = rgd || gggp[`${slot}Rgd`] || abczNode?.rgd || null;
  }

  const clean = (v?: string | null) => {
    if (!v || typeof v !== 'string') return null;
    const t = v.trim();
    return t && t !== '-' && t.toUpperCase() !== 'ND' && t.toUpperCase() !== 'NI' ? t : null;
  };

  return {
    name: clean(name),
    rgd: clean(rgd),
    animalId: animalId && typeof animalId === 'string' ? animalId : null,
  };
}

export function extractAncestorSubtreeFromChild(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  childAnimal: any,
  targetSlot: AncestorSlotKey
): {
  genealogy: Record<string, string | null>;
  pedigree: Record<string, unknown>;
} {
  const mappings: Array<{ src: AncestorSlotKey; dest: AncestorSlotKey }> = [];
  const walk = (srcSlot: AncestorSlotKey, destSlot: AncestorSlotKey) => {
    mappings.push({ src: srcSlot, dest: destSlot });
    const sp = CHILD_PARENTS_MAP[srcSlot];
    const dp = CHILD_PARENTS_MAP[destSlot];
    if (sp.father && dp.father) walk(sp.father, dp.father);
    if (sp.mother && dp.mother) walk(sp.mother, dp.mother);
  };
  const rootParents = CHILD_PARENTS_MAP[targetSlot];
  if (rootParents.father) walk('father', rootParents.father);
  if (rootParents.mother) walk('mother', rootParents.mother);

  const genealogyOut: Record<string, string | null> = {};
  const greatGrandparentsOut: Record<string, string> = {};
  const greatGreatGrandparentsOut: Record<string, string> = {};
  const ancestorLinksOut: Record<string, string> = {};

  for (const { src, dest } of mappings) {
    const val = readSlotFromAnimal(childAnimal, dest);
    if (!val.name && !val.rgd && !val.animalId) continue;
    const desc = SLOT_BY_KEY.get(src);
    if (!desc) continue;

    if (val.animalId) {
      ancestorLinksOut[src] = val.animalId;
    }
    if (desc.generation === 1 || desc.generation === 2) {
      genealogyOut[`${src}Name`] = val.name;
      genealogyOut[`${src}Rgd`] = val.rgd;
      genealogyOut[`${src}Id`] = val.animalId;
    } else if (desc.generation === 3) {
      greatGrandparentsOut[`${src}Name`] = val.name || '';
      greatGrandparentsOut[`${src}Rgd`] = val.rgd || '';
    } else {
      greatGreatGrandparentsOut[`${src}Name`] = val.name || '';
      greatGreatGrandparentsOut[`${src}Rgd`] = val.rgd || '';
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
