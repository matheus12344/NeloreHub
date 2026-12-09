import { handleAuthError, requireAppAccess } from "@/lib/auth/server-auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withPrivateCors as withCors } from "@/lib/security/cors";

export const runtime = "nodejs";

export async function OPTIONS(request: Request) {
  return withCors(request, new NextResponse(null, { status: 204 }));
}

export async function GET(request: Request) {
  try {
    await requireAppAccess(request);
    const animals = await prisma.animal.findMany({
      select: {
        id: true,
        name: true,
        alternativeName: true,
        rgd: true,
        lineage: true,
        category: true,
        imageUrl: true,
        race: true,
        breeder: true,
        genealogy: {
          select: {
            fatherName: true,
            fatherRgd: true,
            motherName: true,
            motherRgd: true,
            paternalGrandfatherName: true,
            paternalGrandmotherName: true,
            maternalGrandfatherName: true,
            maternalGrandmotherName: true,
          },
        },
        awards: {
          select: {
            id: true,
            title: true,
            description: true,
            event: true,
            year: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    const response = NextResponse.json({
      total: animals.length,
      animals,
    });

    return withCors(request, response);
  } catch (error) {
    const auth = handleAuthError(error);
    if (auth) return withCors(request, auth);
    console.error("Erro ao carregar catálogo do quiz:", error);
    return withCors(
      request,
      NextResponse.json({ error: "Falha ao carregar catálogo para o quiz." }, { status: 500 })
    );
  }
}

