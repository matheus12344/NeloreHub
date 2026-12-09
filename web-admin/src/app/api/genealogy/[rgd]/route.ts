import { genealogyError, lookupGenealogy } from "@/services/abcz/abcz.http";

/** Legacy URL remains available, now requiring the official RGD qualifiers. */
export async function GET(request: Request, { params }: { params: Promise<{ rgd: string }> }) {
  try {
    const { rgd } = await params;
    const search = new URL(request.url).searchParams;
    return await lookupGenealogy({ mode: "rgd", rgd, race: search.get("race"), bloodGrade: search.get("bloodGrade"), sex: search.get("sex") });
  } catch (error) { return genealogyError(error); }
}
