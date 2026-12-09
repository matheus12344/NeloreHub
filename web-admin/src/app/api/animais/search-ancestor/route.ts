import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readPedigree } from "@/lib/genealogy/genealogy-provider";
import {
  detectCircularRelationship,
  fetchCatalogIndexFromDb,
  resolveGenealogyFromCatalog,
} from "@/lib/genealogy/smart-genealogy";
import { handleAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "search_ancestor", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    await requireAdminContext(request, "animais_search_ancestor");

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim().slice(0, 80) || "";
    const sex = searchParams.get("sex")?.trim().toUpperCase();
    const excludeId = searchParams.get("excludeId")?.trim().slice(0, 80) || "";

    if (!query || query.length < 2) {
      return NextResponse.json([]);
    }

    const searchFilter: Prisma.AnimalWhereInput = {
      OR: [
        { id: { equals: query } },
        { name: { contains: query, mode: "insensitive" } },
        { alternativeName: { contains: query, mode: "insensitive" } },
        { rgd: { contains: query, mode: "insensitive" } },
      ],
    };

    const where: Prisma.AnimalWhereInput = excludeId
      ? { AND: [{ id: { not: excludeId } }, searchFilter] }
      : searchFilter;

    if (sex === "M" || sex === "MACHO") {
      where.sex = { contains: "M", mode: "insensitive" };
    } else if (sex === "F" || sex === "FEMEA" || sex === "FÊMEA") {
      where.sex = { contains: "F", mode: "insensitive" };
    }

    const [results, catalogIndex] = await Promise.all([
      prisma.animal.findMany({
        where,
        include: {
          genealogy: true,
        },
        take: 15,
        orderBy: {
          name: "asc",
        },
      }),
      fetchCatalogIndexFromDb(prisma),
    ]);

    const formatted = results.map((animal) => {
      const pedObj = readPedigree(animal.pedigree);
      const resolvedTree = resolveGenealogyFromCatalog(
        animal.id,
        animal.genealogy,
        pedObj,
        catalogIndex.byId,
        catalogIndex.byRgd
      );
      const cycleCheck = excludeId
        ? detectCircularRelationship(excludeId, [animal.id], catalogIndex.byId)
        : { hasCycle: false, path: [] };

      return {
        id: animal.id,
        name: animal.name,
        alternativeName: animal.alternativeName,
        rgd: animal.rgd,
        sex: animal.sex,
        category: animal.category,
        lineage: animal.lineage,
        breeder: animal.breeder,
        birthDate: animal.birthDate,
        imageUrl: animal.imageUrl,
        genealogy: {
          ...animal.genealogy,
          ...resolvedTree.genealogy,
        },
        pedigree: {
          ...pedObj,
          greatGrandparents: resolvedTree.greatGrandparents,
          greatGreatGrandparents: resolvedTree.greatGreatGrandparents,
          ancestorLinks: resolvedTree.ancestorLinks,
        },
        resolvedTree,
        wouldCreateCycle: cycleCheck.hasCycle,
        cycleReason: cycleCheck.message || null,
      };
    });

    return NextResponse.json(formatted);
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Erro na busca de ancestrais:", error);
    return NextResponse.json(
      { error: "Erro ao buscar ancestrais" },
      { status: 500 }
    );
  }
}
