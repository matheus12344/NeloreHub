import sanitizeHtml from "sanitize-html";

const RICH_TEXT_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "ul",
    "ol",
    "li",
    "blockquote",
    "h3",
    "h4",
    "a",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
  },
  allowedSchemes: ["https", "mailto"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", {
      rel: "noopener noreferrer",
      target: "_blank",
    }),
  },
};

export function sanitizeRichHtml(input: unknown): string {
  if (typeof input !== "string") return "";
  const normalized = input
    .replace(/&nbsp;/gi, " ")
    .replace(/\u00A0/g, " ")
    .trim();
  if (!normalized) return "";
  return sanitizeHtml(normalized, RICH_TEXT_OPTIONS).trim();
}

export function sanitizeOptionalRichHtml(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  const cleaned = sanitizeRichHtml(input);
  return cleaned.length > 0 ? cleaned : null;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === "object") return raw as T;
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function sanitizePublicPedigree(rawPedigree: unknown): Record<string, unknown> {
  const obj = safeJsonParse<Record<string, unknown>>(rawPedigree, {});
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return {};
  }

  const rawGgp =
    obj.greatGrandparents && typeof obj.greatGrandparents === "object" && !Array.isArray(obj.greatGrandparents)
      ? { ...(obj.greatGrandparents as Record<string, unknown>) }
      : {};

  const rawGggpSource = obj.greatGreatGrandparents ?? obj.fourthGeneration;
  const rawGggp =
    rawGggpSource && typeof rawGggpSource === "object" && !Array.isArray(rawGggpSource)
      ? { ...(rawGggpSource as Record<string, unknown>) }
      : {};

  // Project 4th-generation names/RGDs from ABCZ genealogy if present, without exposing raw ABCZ metadata
  const abcz = obj.abcz as
    | {
        genealogy?: Record<string, Record<"father" | "mother", { name?: string; rgd?: string }>>;
      }
    | undefined;
  const abczGen = abcz?.genealogy;
  if (abczGen && typeof abczGen === "object") {
    const mapRole = (targetKey: string, branch: string, parent: "father" | "mother", prop: "name" | "rgd") => {
      if (!rawGgp[targetKey] && abczGen[branch]?.[parent]?.[prop]) {
        rawGgp[targetKey] = abczGen[branch][parent][prop];
      }
    };
    mapRole("paternalGGF1Name", "paternalGrandfather", "father", "name");
    mapRole("paternalGGF1Rgd", "paternalGrandfather", "father", "rgd");
    mapRole("paternalGGM1Name", "paternalGrandfather", "mother", "name");
    mapRole("paternalGGM1Rgd", "paternalGrandfather", "mother", "rgd");
    mapRole("paternalGGF2Name", "paternalGrandmother", "father", "name");
    mapRole("paternalGGF2Rgd", "paternalGrandmother", "father", "rgd");
    mapRole("paternalGGM2Name", "paternalGrandmother", "mother", "name");
    mapRole("paternalGGM2Rgd", "paternalGrandmother", "mother", "rgd");
    mapRole("maternalGGF1Name", "maternalGrandfather", "father", "name");
    mapRole("maternalGGF1Rgd", "maternalGrandfather", "father", "rgd");
    mapRole("maternalGGM1Name", "maternalGrandfather", "mother", "name");
    mapRole("maternalGGM1Rgd", "maternalGrandfather", "mother", "rgd");
    mapRole("maternalGGF2Name", "maternalGrandmother", "father", "name");
    mapRole("maternalGGF2Rgd", "maternalGrandmother", "father", "rgd");
    mapRole("maternalGGM2Name", "maternalGrandmother", "mother", "name");
    mapRole("maternalGGM2Rgd", "maternalGrandmother", "mother", "rgd");
  }

  const sanitized: Record<string, unknown> = {};
  if (Boolean(obj.isNewOption)) {
    sanitized.isNewOption = true;
  }
  if (obj.newOption && typeof obj.newOption === "object" && !Array.isArray(obj.newOption)) {
    sanitized.newOption = obj.newOption;
  }
  if (Object.keys(rawGgp).length > 0) {
    sanitized.greatGrandparents = rawGgp;
  }
  if (Object.keys(rawGggp).length > 0) {
    sanitized.greatGreatGrandparents = rawGggp;
  }
  if (obj.ancestorLinks && typeof obj.ancestorLinks === "object" && !Array.isArray(obj.ancestorLinks)) {
    const cleanLinks: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.ancestorLinks as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) {
        cleanLinks[k] = v.trim();
      }
    }
    if (Object.keys(cleanLinks).length > 0) {
      sanitized.ancestorLinks = cleanLinks;
    }
  }
  return sanitized;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function formatAndFilterAnimal(animal: any, options: { canViewPremium: boolean; isAdmin?: boolean }) {
  const { canViewPremium, isAdmin = false } = options;

  let galleryArr = safeJsonParse<string[]>(animal.gallery, []);
  if (!Array.isArray(galleryArr)) galleryArr = [];
  if (Array.isArray(animal.images) && animal.images.length > 0) {
    galleryArr = animal.images.map((img: { url: string }) => img.url);
  }

  const parsedPedigree = isAdmin
    ? safeJsonParse<Record<string, unknown>>(animal.pedigree, {})
    : sanitizePublicPedigree(animal.pedigree);

  const rawDeps = safeJsonParse<unknown[]>(animal.deps, []);
  const parsedDeps = Array.isArray(rawDeps) ? rawDeps : [];

  const rawSeller = safeJsonParse<Record<string, unknown>>(animal.sellerContact, {});
  const sellerObj = rawSeller && typeof rawSeller === "object" && !Array.isArray(rawSeller) ? rawSeller : {};

  const filteredSeller =
    isAdmin || canViewPremium
      ? sellerObj
      : {
          ...(sellerObj.farmName ? { farmName: sellerObj.farmName } : {}),
          ...(sellerObj.city ? { city: sellerObj.city } : {}),
          ...(sellerObj.uf ? { uf: sellerObj.uf } : {}),
        };

  const breederProfile = animal.breederProfile
    ? {
        ...animal.breederProfile,
        phone: isAdmin || canViewPremium ? animal.breederProfile.phone : "",
        whatsapp: isAdmin || canViewPremium ? animal.breederProfile.whatsapp : "",
      }
    : null;

  return {
    ...animal,
    technicalComment: sanitizeRichHtml(animal.technicalComment),
    historicalInfo: sanitizeOptionalRichHtml(animal.historicalInfo),
    gallery: galleryArr,
    pedigree: parsedPedigree,
    deps: isAdmin || canViewPremium ? parsedDeps : [],
    hasLockedDeps: !(isAdmin || canViewPremium) && parsedDeps.length > 0,
    sellerContact: filteredSeller,
    breederProfile,
  };
}

