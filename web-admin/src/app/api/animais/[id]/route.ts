import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireABCZAdmin } from "@/services/abcz/abcz.access";
import { prepareGenealogyPersistence, verifyImportToken } from "@/services/abcz/abcz.import";
import { ABCZError } from "@/services/abcz/abcz.service";
import { genealogyLinkUpdates, preventDuplicateABCZAnimal } from "@/services/abcz/abcz.persistence";
import { handleAuthError, requireAppAccess } from "@/lib/auth/server-auth";
import {
  enrichAnimalWithResolvedGenealogy,
  extractAncestorSubtreeFromChild,
  fetchCatalogIndexFromDb,
  findCatalogAnimalForVirtualAncestor,
  findDescendantsForAncestor,
  parseVirtualAncestorId,
  syncAnimalRelationshipsAndDescendants,
  validateGenealogyIntegrity,
  VIRTUAL_ANCESTOR_PREFIX,
} from "@/lib/genealogy/smart-genealogy";
import {
  formatAndFilterAnimal,
  sanitizeOptionalRichHtml,
  sanitizeRichHtml,
} from "@/lib/security/sanitize";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";
import { handleCorsPreflight, withPrivateCors as withCors } from "@/lib/security/cors";

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request);
}

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const rateLimited = checkRateLimit(request, "animais_detail", 120, 60_000);
  if (rateLimited) return withCors(request, rateLimited);

  try {
    const params = await props.params;
    const rawId = params.id?.trim() ?? "";
    let idOrSlug = rawId;
    try {
      idOrSlug = decodeURIComponent(rawId).trim();
    } catch {
      idOrSlug = rawId;
    }

    const isVirtualId = idOrSlug.startsWith(VIRTUAL_ANCESTOR_PREFIX);
    if (!idOrSlug || idOrSlug.length > (isVirtualId ? 512 : 160)) {
      return withCors(
        request,
        NextResponse.json(
          { error: "Identificador de animal inválido" },
          { status: 400 }
        )
      );
    }

    const { isAdmin, canViewPremium } = await requireAppAccess(request);

    const detailInclude = {
      measurements: true,
      awards: { orderBy: { sortOrder: "asc" as const } },
      images: { orderBy: { sortOrder: "asc" as const } },
      genealogy: true,
      breederProfile: true,
    };

    const [directAnimal, catalogIndex] = await Promise.all([
      isVirtualId
        ? Promise.resolve(null)
        : prisma.animal.findFirst({
          where: {
            OR: [{ id: idOrSlug }, { slug: idOrSlug }],
          },
          include: detailInclude,
        }),
      fetchCatalogIndexFromDb(prisma),
    ]);

    let animal = directAnimal;

    if (!animal && isVirtualId) {
      const virtualPayload = parseVirtualAncestorId(idOrSlug);
      if (virtualPayload) {
        const matchedCatalog = findCatalogAnimalForVirtualAncestor(
          virtualPayload,
          catalogIndex.byId,
          catalogIndex.byRgd,
          catalogIndex.byName
        );
        if (matchedCatalog) {
          animal = await prisma.animal.findFirst({
            where: { id: matchedCatalog.id },
            include: detailInclude,
          });
        }

        if (!animal) {
          const childNode = virtualPayload.childId
            ? catalogIndex.byId.get(virtualPayload.childId)
            : undefined;
          const subtree =
            childNode && virtualPayload.slot
              ? extractAncestorSubtreeFromChild(
                childNode,
                virtualPayload.slot,
                catalogIndex.byId,
                catalogIndex.byRgd,
                catalogIndex.byName
              )
              : { genealogy: {}, pedigree: {} };

          const descendants = findDescendantsForAncestor(
            {
              name: virtualPayload.name,
              rgd: virtualPayload.rgd,
              sex: virtualPayload.sex === "F" ? "Fêmea" : "Macho",
            },
            catalogIndex.byId,
            catalogIndex.byRgd,
            catalogIndex.byName
          ).map(({ animal: desc, slotLabel, slotKey }) => ({
            id: desc.id,
            name: desc.name,
            rgd: desc.rgd ?? null,
            sex: desc.sex ?? null,
            lineage: desc.lineage ?? null,
            category: desc.category ?? null,
            imageUrl: desc.imageUrl ?? null,
            relationLabel: slotLabel,
            relationSlot: slotKey,
          }));

          const virtualAnimal = {
            id: idOrSlug,
            slug: idOrSlug,
            name: virtualPayload.name,
            alternativeName: null,
            rgd: virtualPayload.rgd,
            sex: virtualPayload.sex === "F" ? "Fêmea" : "Macho",
            category: "Matriz/Reprodutor Histórico",
            lineage: "Nelore PO",
            breeder: null,
            birthDate: null,
            imageUrl: null,
            gallery: "[]",
            images: [],
            awards: [],
            measurements: null,
            deps: "[]",
            technicalComment: "",
            historicalInfo: null,
            sellerContact: "{}",
            breederProfile: null,
            isVirtualAncestor: true,
            sourceChild: childNode ? { id: childNode.id, name: childNode.name } : null,
            descendants,
            genealogy: Object.keys(subtree.genealogy).length > 0 ? subtree.genealogy : null,
            pedigree: JSON.stringify(subtree.pedigree),
          };

          const enrichedVirtual = enrichAnimalWithResolvedGenealogy(
            virtualAnimal,
            catalogIndex.byId,
            catalogIndex.byRgd,
            { preserveResolvedInPedigree: isAdmin }
          );
          const formattedVirtual = formatAndFilterAnimal(enrichedVirtual, {
            canViewPremium,
            isAdmin,
          });
          return withCors(request, NextResponse.json(formattedVirtual));
        }
      }
    }

    if (!animal) {
      return withCors(
        request,
        NextResponse.json(
          { error: "Animal não encontrado" },
          { status: 404 }
        )
      );
    }

    const enriched = enrichAnimalWithResolvedGenealogy(
      animal,
      catalogIndex.byId,
      catalogIndex.byRgd,
      { preserveResolvedInPedigree: isAdmin }
    );
    const descendants = findDescendantsForAncestor(
      {
        id: animal.id,
        name: animal.name,
        rgd: animal.rgd,
        sex: animal.sex,
      },
      catalogIndex.byId,
      catalogIndex.byRgd,
      catalogIndex.byName
    ).map(({ animal: desc, slotLabel, slotKey }) => ({
      id: desc.id,
      name: desc.name,
      rgd: desc.rgd ?? null,
      sex: desc.sex ?? null,
      lineage: desc.lineage ?? null,
      category: desc.category ?? null,
      imageUrl: desc.imageUrl ?? null,
      relationLabel: slotLabel,
      relationSlot: slotKey,
    }));

    const formatted = formatAndFilterAnimal(
      { ...enriched, descendants },
      { canViewPremium, isAdmin }
    );
    return withCors(request, NextResponse.json(formatted));
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("Erro no GET /api/animais/[id]:", error);
    return withCors(
      request,
      NextResponse.json(
        { error: "Erro ao buscar detalhes do animal" },
        { status: 500 }
      )
    );
  }
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const tooLarge = checkMaxContentLength(request, 256 * 1024);
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "animais_write", 30, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminAuthId = await requireABCZAdmin(request);

    const params = await props.params;
    const id = params.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Dados de atualização inválidos." }, { status: 400 });
    }

    const existing = await prisma.animal.findUnique({
      where: { id },
      include: { genealogy: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Animal não encontrado para atualização" },
        { status: 404 }
      );
    }

    const verified = body.abczImportToken
      ? verifyImportToken(body.abczImportToken, adminAuthId, id)
      : undefined;
    const genePersistence = prepareGenealogyPersistence(
      {
        ...body,
        rgd: body.rgd === undefined ? existing.rgd : body.rgd,
        genealogy: body.genealogy ? { ...existing.genealogy, ...body.genealogy } : undefined,
      },
      existing.pedigree,
      verified
    );

    const catalogIndex = await fetchCatalogIndexFromDb(prisma);
    const linkUpdates = body.genealogy ? genealogyLinkUpdates(existing.genealogy, body.genealogy) : {};
    const effectiveGenealogy = body.genealogy
      ? { ...existing.genealogy, ...body.genealogy, ...linkUpdates }
      : existing.genealogy;
    const integrity = validateGenealogyIntegrity(
      id,
      effectiveGenealogy,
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

    const sanitizedLinkUpdates = Object.fromEntries(
      Object.entries(linkUpdates).map(([key, value]) => [key, safeAncestorId(value)])
    );

    const updatedResponse = await prisma.$transaction(async (tx) => {
      if (verified) await preventDuplicateABCZAnimal(tx, verified.genealogy.animal.externalId, id);

      await tx.animal.update({
        where: { id },
        data: {
          name: body.name !== undefined ? String(body.name).trim().slice(0, 180) : existing.name,
          alternativeName:
            body.alternativeName !== undefined
              ? body.alternativeName
                ? String(body.alternativeName).trim().slice(0, 180)
                : null
              : existing.alternativeName,
          rgd:
            body.rgd !== undefined
              ? body.rgd
                ? String(body.rgd).trim().slice(0, 60)
                : null
              : existing.rgd,
          birthDate:
            body.birthDate !== undefined
              ? body.birthDate
                ? String(body.birthDate).trim().slice(0, 40)
                : null
              : existing.birthDate,
          lineage:
            body.lineage !== undefined
              ? body.lineage
                ? String(body.lineage).trim().slice(0, 100)
                : null
              : existing.lineage,
          category: body.category || existing.category,
          sex: body.sex || existing.sex,
          imageUrl:
            body.imageUrl !== undefined
              ? String(body.imageUrl || "").trim().slice(0, 1024)
              : existing.imageUrl,
          technicalComment:
            body.technicalComment !== undefined
              ? sanitizeRichHtml(body.technicalComment)
              : existing.technicalComment,
          historicalInfo:
            body.historicalInfo !== undefined
              ? sanitizeOptionalRichHtml(body.historicalInfo)
              : existing.historicalInfo,
          weight: body.weight !== undefined ? body.weight : existing.weight,
          pedigree: genePersistence.pedigree,
        },
      });

      if (body.measurements) {
        await tx.animalMeasurement.upsert({
          where: { animalId: id },
          create: {
            animalId: id,
            frontHeightCm: body.measurements.frontHeightCm ? Number(body.measurements.frontHeightCm) : null,
            rearHeightCm: body.measurements.rearHeightCm ? Number(body.measurements.rearHeightCm) : null,
            bodyLengthCm: body.measurements.bodyLengthCm ? Number(body.measurements.bodyLengthCm) : null,
            chestCircumferenceCm: body.measurements.chestCircumferenceCm ? Number(body.measurements.chestCircumferenceCm) : null,
            rumpLengthCm: body.measurements.rumpLengthCm ? Number(body.measurements.rumpLengthCm) : null,
            rumpWidthCm: body.measurements.rumpWidthCm ? Number(body.measurements.rumpWidthCm) : null,
            scrotalCircumferenceCm: body.measurements.scrotalCircumferenceCm ? Number(body.measurements.scrotalCircumferenceCm) : null,
            maxWeightKg: body.measurements.maxWeightKg ? Number(body.measurements.maxWeightKg) : null,
          },
          update: {
            frontHeightCm: body.measurements.frontHeightCm !== undefined ? (body.measurements.frontHeightCm ? Number(body.measurements.frontHeightCm) : null) : undefined,
            rearHeightCm: body.measurements.rearHeightCm !== undefined ? (body.measurements.rearHeightCm ? Number(body.measurements.rearHeightCm) : null) : undefined,
            bodyLengthCm: body.measurements.bodyLengthCm !== undefined ? (body.measurements.bodyLengthCm ? Number(body.measurements.bodyLengthCm) : null) : undefined,
            chestCircumferenceCm: body.measurements.chestCircumferenceCm !== undefined ? (body.measurements.chestCircumferenceCm ? Number(body.measurements.chestCircumferenceCm) : null) : undefined,
            rumpLengthCm: body.measurements.rumpLengthCm !== undefined ? (body.measurements.rumpLengthCm ? Number(body.measurements.rumpLengthCm) : null) : undefined,
            rumpWidthCm: body.measurements.rumpWidthCm !== undefined ? (body.measurements.rumpWidthCm ? Number(body.measurements.rumpWidthCm) : null) : undefined,
            scrotalCircumferenceCm: body.measurements.scrotalCircumferenceCm !== undefined ? (body.measurements.scrotalCircumferenceCm ? Number(body.measurements.scrotalCircumferenceCm) : null) : undefined,
            maxWeightKg: body.measurements.maxWeightKg !== undefined ? (body.measurements.maxWeightKg ? Number(body.measurements.maxWeightKg) : null) : undefined,
          },
        });
      }

      if (body.genealogy) {
        await tx.animalGenealogy.upsert({
          where: { animalId: id },
          create: {
            animalId: id,
            fatherName: body.genealogy.fatherName?.trim() || null,
            fatherRgd: body.genealogy.fatherRgd?.trim() || null,
            fatherId: safeAncestorId(body.genealogy.fatherId),
            motherName: body.genealogy.motherName?.trim() || null,
            motherRgd: body.genealogy.motherRgd?.trim() || null,
            motherId: safeAncestorId(body.genealogy.motherId),
            paternalGrandfatherName: body.genealogy.paternalGrandfatherName?.trim() || null,
            paternalGrandfatherRgd: body.genealogy.paternalGrandfatherRgd?.trim() || null,
            paternalGrandfatherId: safeAncestorId(body.genealogy.paternalGrandfatherId),
            paternalGrandmotherName: body.genealogy.paternalGrandmotherName?.trim() || null,
            paternalGrandmotherRgd: body.genealogy.paternalGrandmotherRgd?.trim() || null,
            paternalGrandmotherId: safeAncestorId(body.genealogy.paternalGrandmotherId),
            maternalGrandfatherName: body.genealogy.maternalGrandfatherName?.trim() || null,
            maternalGrandfatherRgd: body.genealogy.maternalGrandfatherRgd?.trim() || null,
            maternalGrandfatherId: safeAncestorId(body.genealogy.maternalGrandfatherId),
            maternalGrandmotherName: body.genealogy.maternalGrandmotherName?.trim() || null,
            maternalGrandmotherRgd: body.genealogy.maternalGrandmotherRgd?.trim() || null,
            maternalGrandmotherId: safeAncestorId(body.genealogy.maternalGrandmotherId),
            source: genePersistence.source,
            lastUpdatedAt: genePersistence.lastUpdatedAt,
          },
          update: {
            ...sanitizedLinkUpdates,
            fatherName: body.genealogy.fatherName === undefined ? undefined : (body.genealogy.fatherName?.trim() || null),
            fatherRgd: body.genealogy.fatherRgd === undefined ? undefined : (body.genealogy.fatherRgd?.trim() || null),
            motherName: body.genealogy.motherName === undefined ? undefined : (body.genealogy.motherName?.trim() || null),
            motherRgd: body.genealogy.motherRgd === undefined ? undefined : (body.genealogy.motherRgd?.trim() || null),
            paternalGrandfatherName: body.genealogy.paternalGrandfatherName === undefined ? undefined : (body.genealogy.paternalGrandfatherName?.trim() || null),
            paternalGrandfatherRgd: body.genealogy.paternalGrandfatherRgd === undefined ? undefined : (body.genealogy.paternalGrandfatherRgd?.trim() || null),
            paternalGrandmotherName: body.genealogy.paternalGrandmotherName === undefined ? undefined : (body.genealogy.paternalGrandmotherName?.trim() || null),
            paternalGrandmotherRgd: body.genealogy.paternalGrandmotherRgd === undefined ? undefined : (body.genealogy.paternalGrandmotherRgd?.trim() || null),
            maternalGrandfatherName: body.genealogy.maternalGrandfatherName === undefined ? undefined : (body.genealogy.maternalGrandfatherName?.trim() || null),
            maternalGrandfatherRgd: body.genealogy.maternalGrandfatherRgd === undefined ? undefined : (body.genealogy.maternalGrandfatherRgd?.trim() || null),
            maternalGrandmotherName: body.genealogy.maternalGrandmotherName === undefined ? undefined : (body.genealogy.maternalGrandmotherName?.trim() || null),
            maternalGrandmotherRgd: body.genealogy.maternalGrandmotherRgd === undefined ? undefined : (body.genealogy.maternalGrandmotherRgd?.trim() || null),
            source: genePersistence.source,
            lastUpdatedAt: genePersistence.lastUpdatedAt,
          },
        });
      }

      if (Array.isArray(body.awards)) {
        await tx.animalAward.deleteMany({ where: { animalId: id } });
        if (body.awards.length > 0) {
          await tx.animalAward.createMany({
            data: body.awards.slice(0, 50).map(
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
                animalId: id,
                title: aw.title?.trim() || null,
                event: aw.event?.trim() || null,
                location: aw.location?.trim() || null,
                year: aw.year?.trim() || null,
                description: aw.description?.trim() || "Premiação registrada",
                sortOrder: aw.sortOrder ?? idx + 1,
              })
            ),
          });
        }
      }

      if (Array.isArray(body.images)) {
        await tx.animalImage.deleteMany({ where: { animalId: id } });
        if (body.images.length > 0) {
          await tx.animalImage.createMany({
            data: body.images.slice(0, 30).map(
              (
                img: { url: string; caption?: string; isMain?: boolean; sortOrder?: number },
                idx: number
              ) => ({
                animalId: id,
                url: String(img.url || "").trim().slice(0, 1024),
                caption: img.caption ? String(img.caption).trim().slice(0, 240) : null,
                isMain: Boolean(img.isMain || idx === 0),
                sortOrder: img.sortOrder ?? idx + 1,
              })
            ),
          });
        }

        const allImageUrls = body.images
          .map((img: string | { url?: string }) => (typeof img === "string" ? img : img.url))
          .filter((url: string | undefined): url is string => Boolean(url));
        await tx.animal.update({
          where: { id },
          data: {
            gallery: JSON.stringify(allImageUrls),
          },
        });
      }

      const fullUpdated = await tx.animal.findUnique({
        where: { id },
        include: {
          measurements: true,
          awards: { orderBy: { sortOrder: "asc" } },
          images: { orderBy: { sortOrder: "asc" } },
          genealogy: true,
          breederProfile: true,
        },
      });

      return NextResponse.json(fullUpdated);
    });

    await syncAnimalRelationshipsAndDescendants(prisma, id);

    await recordAuditLog({
      actorAuthId: adminAuthId,
      action: "ANIMAL_UPDATED",
      resourceType: "animal",
      resourceId: id,
      request,
    });

    return updatedResponse;
  } catch (error) {
    if (error instanceof ABCZError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error("Erro ao atualizar animal:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar os dados do animal" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const rateLimited = checkRateLimit(request, "animais_delete", 20, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminAuthId = await requireABCZAdmin(request);

    const params = await props.params;
    const id = params.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }

    await prisma.animal.delete({
      where: { id },
    });

    await recordAuditLog({
      actorAuthId: adminAuthId,
      action: "ANIMAL_DELETED",
      resourceType: "animal",
      resourceId: id,
      request,
    });

    return NextResponse.json({ success: true, message: "Animal excluído com sucesso." });
  } catch (error) {
    if (error instanceof ABCZError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error("Erro ao excluir animal:", error);
    return NextResponse.json(
      { error: "Erro ao excluir animal" },
      { status: 500 }
    );
  }
}
