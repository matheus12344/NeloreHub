import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeIdentifier } from "@/lib/genealogy/genealogy-provider";
import { handleAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "check_rgd", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    await requireAdminContext(request, "animais_check_rgd");

    const { searchParams } = new URL(request.url);
    const rawRgd = searchParams.get("rgd")?.trim().slice(0, 60) || "";
    const excludeId = searchParams.get("excludeId")?.trim().slice(0, 80) || "";

    if (!rawRgd || rawRgd.toUpperCase() === "ND") {
      return NextResponse.json({ available: true });
    }

    const normalizedTarget = normalizeIdentifier(rawRgd);

    const candidates = await prisma.animal.findMany({
      where: {
        rgd: { not: null },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: {
        id: true,
        name: true,
        alternativeName: true,
        rgd: true,
      },
      take: 5000,
    });

    const conflict = candidates.find(
      (c) => c.rgd && normalizeIdentifier(c.rgd) === normalizedTarget
    );

    if (conflict) {
      return NextResponse.json({
        available: false,
        conflict: {
          id: conflict.id,
          name: conflict.name,
          alternativeName: conflict.alternativeName,
          rgd: conflict.rgd,
        },
      });
    }

    return NextResponse.json({ available: true });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Erro ao verificar duplicidade de RGD:", error);
    return NextResponse.json(
      { error: "Erro ao verificar duplicidade de RGD" },
      { status: 500 }
    );
  }
}
