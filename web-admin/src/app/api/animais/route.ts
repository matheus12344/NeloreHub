import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateSlug } from "@/lib/formatters";
import { requireABCZAdmin } from "@/services/abcz/abcz.access";
import { prepareGenealogyPersistence, verifyImportToken } from "@/services/abcz/abcz.import";
import { ABCZError } from "@/services/abcz/abcz.service";
import { preventDuplicateABCZAnimal } from "@/services/abcz/abcz.persistence";
import { handleAuthError, requireAppAccess } from "@/lib/auth/server-auth";
import { loadAdminCatalogSummary } from "@/lib/admin-catalog";
import {
  buildCatalogIndex,
  enrichAnimalWithResolvedGenealogy,
  fetchCatalogIndexFromDb,
  syncAnimalRelationshipsAndDescendants,
  validateGenealogyIntegrity,
} from "@/lib/genealogy/smart-genealogy";
import {
  formatAndFilterAnimal,
  sanitizeOptionalRichHtml,
  sanitizeRichHtml,
} from "@/lib/security/sanitize";
import {
  checkMaxContentLength,
  checkRateLimit,
  parsePagination,
} from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withPrivateCors as withCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "animais_list", 120, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim().slice(0, 120) || "";
    const lineage = searchParams.get("lineage")?.trim().slice(0, 80) || "";
    const category = searchParams.get("category")?.trim().slice(0, 80) || "";
    const breederId = searchParams.get("breederId")?.trim().slice(0, 80) || "";
    const { take, skip } = parsePagination(searchParams, 2000, 5000);

    const { isAdmin, canViewPremium } = await requireAppAccess(request);
    if (searchParams.get("view") === "summary") {
      if (!isAdmin) return withCors(request, NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403 }));
      return withCors(request, NextResponse.json(await loadAdminCatalogSummary()));
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};

    if (lineage) {
      where.lineage = { contains: lineage, mode: "insensitive" };
    }

    if (category && category !== "Todos" && category !== "Para você") {
      if (category === "Sêmen Disponível") {
        where.semenAvailable = true;
      } else {
        where.category = category;
      }
    }

    if (breederId) {
      where.breederId = breederId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { alternativeName: { contains: search, mode: "insensitive" } },
        { rgd: { contains: search, mode: "insensitive" } },
        { lineage: { contains: search, mode: "insensitive" } },
        { breeder: { contains: search, mode: "insensitive" } },
      ];
    }

    const animais = await prisma.animal.findMany({
      where,
      take,
      skip,
      include: {
        measurements: true,
        awards: { orderBy: { sortOrder: "asc" } },
        images: { orderBy: { sortOrder: "asc" } },
        genealogy: true,
        breederProfile: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const catalogIndex =
      search || lineage || (category && category !== "Todos" && category !== "Para você") || breederId
        ? await fetchCatalogIndexFromDb(prisma)
        : buildCatalogIndex(animais);

    const formattedAnimais = animais.map((a) => {
      const enriched = enrichAnimalWithResolvedGenealogy(
        a,
        catalogIndex.byId,
        catalogIndex.byRgd,
        { preserveResolvedInPedigree: isAdmin }
      );
      return formatAndFilterAnimal(enriched, { canViewPremium, isAdmin });
    });

    return withCors(request, NextResponse.json(formattedAnimais));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("API Error in GET /api/animais:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao buscar animais na base de dados" },
        { status: 500 }
      )
    );
  }
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, 256 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "animais_write", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminAuthId = await requireABCZAdmin(request);

    let data;
    try {
      data = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return NextResponse.json({ error: "Dados do animal inválidos." }, { status: 400 });
    }

    if (!data.name || typeof data.name !== "string" || !data.name.trim()) {
      return NextResponse.json(
        { error: "O campo 'name' (Nome do animal) é obrigatório." },
        { status: 400 }
      );
    }

    const name = data.name.trim().slice(0, 180);
    const alternativeName = data.alternativeName?.trim()?.slice(0, 180) || null;
    const rgd = data.rgd?.trim()?.slice(0, 60) || null;
    const lineage = data.lineage?.trim()?.slice(0, 100) || null;
    const birthDate = data.birthDate?.trim()?.slice(0, 40) || null;
    const slug = data.slug || generateSlug(name, rgd);
    const technicalComment = sanitizeRichHtml(data.technicalComment);
    const historicalInfo = sanitizeOptionalRichHtml(data.historicalInfo);
    const imageUrl = typeof data.imageUrl === "string" ? data.imageUrl.trim().slice(0, 1024) : "";

    const verified = data.abczImportToken
      ? verifyImportToken(data.abczImportToken, adminAuthId)
      : undefined;
    const genePersistence = prepareGenealogyPersistence(data, undefined, verified);

    const catalogIndex = await fetchCatalogIndexFromDb(prisma);
    const integrity = validateGenealogyIntegrity(
      null,
      data.genealogy,
      genePersistence.pedigree,
      catalogIndex.byId
    );
    if (!integrity.valid) {
      return NextResponse.json(
        { error: integrity.message, code: integrity.code },
        { status: 409 }
      );
    }

    const safeAncestorId = (rawId: unknown) => {
      if (typeof rawId !== "string" || !rawId.trim()) return null;
      const trimmed = rawId.trim();
      return catalogIndex.byId.has(trimmed) ? trimmed : null;
    };

    const newAnimal = await prisma.$transaction(async (tx) => {
      if (verified) await preventDuplicateABCZAnimal(tx, verified.genealogy.animal.externalId);
      const created = await tx.animal.create({
        data: {
          name,
          alternativeName,
          slug,
          rgd,
          birthDate,
          lineage,
          category: data.category || "Touros",
          breederId: data.breederId || null,
          breeder: data.breeder || "NeloreHub",
          imageUrl,
          gallery: JSON.stringify(data.gallery || (imageUrl ? [imageUrl] : [])),
          sex: data.sex || "Macho",
          age: data.age || "ND",
          race: data.race || "Nelore PO",
          weight: data.weight
            ? String(data.weight)
            : data.measurements?.maxWeightKg
              ? `${data.measurements.maxWeightKg} kg`
              : null,
          iabczScore: data.iabczScore || null,
          mgteScore: data.mgteScore || null,
          isFeatured: Boolean(data.isFeatured),
          semenAvailable: Boolean(data.semenAvailable),
          technicalComment,
          historicalInfo,
          pedigree: genePersistence.pedigree,
          deps: JSON.stringify(Array.isArray(data.deps) ? data.deps : []),
          sellerContact: JSON.stringify(
            data.sellerContact && typeof data.sellerContact === "object" ? data.sellerContact : {}
          ),
          publishedAt: new Date().toISOString(),

          measurements: data.measurements
            ? {
              create: {
                frontHeightCm: data.measurements.frontHeightCm
                  ? Number(data.measurements.frontHeightCm)
                  : null,
                rearHeightCm: data.measurements.rearHeightCm
                  ? Number(data.measurements.rearHeightCm)
                  : null,
                bodyLengthCm: data.measurements.bodyLengthCm
                  ? Number(data.measurements.bodyLengthCm)
                  : null,
                chestCircumferenceCm: data.measurements.chestCircumferenceCm
                  ? Number(data.measurements.chestCircumferenceCm)
                  : null,
                rumpLengthCm: data.measurements.rumpLengthCm
                  ? Number(data.measurements.rumpLengthCm)
                  : null,
                rumpWidthCm: data.measurements.rumpWidthCm
                  ? Number(data.measurements.rumpWidthCm)
                  : null,
                scrotalCircumferenceCm: data.measurements.scrotalCircumferenceCm
                  ? Number(data.measurements.scrotalCircumferenceCm)
                  : null,
                maxWeightKg: data.measurements.maxWeightKg
                  ? Number(data.measurements.maxWeightKg)
                  : null,
              },
            }
            : undefined,

          awards:
            Array.isArray(data.awards) && data.awards.length > 0
              ? {
                create: data.awards.slice(0, 50).map(
                  (
                    aw: {
                      title?: string;
                      event?: string;
                      location?: string;
                      year?: string;
                      description: string;
                      sortOrder?: number;
                    },
                    idx: number
                  ) => ({
                    title: aw.title?.trim() || null,
                    event: aw.event?.trim() || null,
                    location: aw.location?.trim() || null,
                    year: aw.year?.trim() || null,
                    description: aw.description?.trim() || "Premiação registrada",
                    sortOrder: aw.sortOrder ?? idx + 1,
                  })
                ),
              }
              : undefined,

          images:
            Array.isArray(data.images) && data.images.length > 0
              ? {
                create: data.images.slice(0, 30).map(
                  (
                    img: { url: string; caption?: string; isMain?: boolean; sortOrder?: number },
                    idx: number
                  ) => ({
                    url: String(img.url || "").trim().slice(0, 1024),
                    caption: img.caption ? String(img.caption).trim().slice(0, 240) : null,
                    isMain: Boolean(img.isMain || idx === 0),
                    sortOrder: img.sortOrder ?? idx + 1,
                  })
                ),
              }
              : undefined,

          genealogy: data.genealogy
            ? {
              create: {
                fatherName: data.genealogy.fatherName?.trim() || null,
                fatherRgd: data.genealogy.fatherRgd?.trim() || null,
                fatherId: safeAncestorId(data.genealogy.fatherId),
                motherName: data.genealogy.motherName?.trim() || null,
                motherRgd: data.genealogy.motherRgd?.trim() || null,
                motherId: safeAncestorId(data.genealogy.motherId),
                paternalGrandfatherName: data.genealogy.paternalGrandfatherName?.trim() || null,
                paternalGrandfatherRgd: data.genealogy.paternalGrandfatherRgd?.trim() || null,
                paternalGrandfatherId: safeAncestorId(data.genealogy.paternalGrandfatherId),
                paternalGrandmotherName: data.genealogy.paternalGrandmotherName?.trim() || null,
                paternalGrandmotherRgd: data.genealogy.paternalGrandmotherRgd?.trim() || null,
                paternalGrandmotherId: safeAncestorId(data.genealogy.paternalGrandmotherId),
                maternalGrandfatherName: data.genealogy.maternalGrandfatherName?.trim() || null,
                maternalGrandfatherRgd: data.genealogy.maternalGrandfatherRgd?.trim() || null,
                maternalGrandfatherId: safeAncestorId(data.genealogy.maternalGrandfatherId),
                maternalGrandmotherName: data.genealogy.maternalGrandmotherName?.trim() || null,
                maternalGrandmotherRgd: data.genealogy.maternalGrandmotherRgd?.trim() || null,
                maternalGrandmotherId: safeAncestorId(data.genealogy.maternalGrandmotherId),
                source: genePersistence.source,
                lastUpdatedAt: genePersistence.lastUpdatedAt,
              },
            }
            : undefined,
        },
        include: {
          measurements: true,
          awards: { orderBy: { sortOrder: "asc" } },
          images: { orderBy: { sortOrder: "asc" } },
          genealogy: true,
          breederProfile: true,
        },
      });
      return created;
    });

    await syncAnimalRelationshipsAndDescendants(prisma, newAnimal.id);

    await recordAuditLog({
      actorAuthId: adminAuthId,
      action: "ANIMAL_CREATED",
      resourceType: "animal",
      resourceId: newAnimal.id,
      metadata: { name, rgd },
      request,
    });

    return NextResponse.json(newAnimal, { status: 201 });
  } catch (error) {
    if (error instanceof ABCZError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error("API POST Error /api/animais:", error);
    return NextResponse.json(
      { error: "Erro ao criar novo animal no banco de dados." },
      { status: 500 }
    );
  }
}
