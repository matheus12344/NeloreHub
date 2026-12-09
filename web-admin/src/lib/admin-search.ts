import { prisma } from "@/lib/prisma";

export const SEARCH_RESULT_LIMIT = 20;

export async function searchAdminRecords(query: string) {
  const match = { contains: query.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const take = SEARCH_RESULT_LIMIT + 1;

  return Promise.all([
    prisma.animal.findMany({
      where: { OR: [{ name: match }, { alternativeName: match }, { rgd: match }, { breeder: match }, { category: match }] },
      select: { id: true, name: true, rgd: true, category: true, breeder: true },
      orderBy: [{ name: "asc" }, { id: "asc" }], take,
    }),
    prisma.auction.findMany({
      where: { OR: [{ title: match }, { organizer: match }] },
      select: { id: true, title: true, organizer: true, date: true, time: true, lotsCount: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take,
    }),
    prisma.user.findMany({
      where: { OR: [{ name: match }, { email: match }, { farmName: match }] },
      select: { id: true, name: true, email: true, farmName: true },
      orderBy: [{ name: "asc" }, { id: "asc" }], take,
    }),
  ]);
}
