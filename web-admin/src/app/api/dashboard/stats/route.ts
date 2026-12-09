import { NextResponse } from "next/server";
import { loadDashboardStats } from "@/lib/dashboard-data";
import { handleAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, "dashboard_stats", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    await requireAdminContext(request, "dashboard_stats");

    return NextResponse.json(await loadDashboardStats(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("API Error GET /api/dashboard/stats:", error);
    return NextResponse.json(
      { error: "Erro ao carregar estatísticas administrativas." },
      { status: 500 }
    );
  }
}
