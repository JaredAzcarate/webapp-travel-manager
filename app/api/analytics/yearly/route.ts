import { getYearlyAnalyticsSummary } from "@/features/analytics/services/yearlyAnalytics.server";
import { requireAdminRole } from "@/lib/auth/panel-session.server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const yearParam = request.nextUrl.searchParams.get("year");
    const year = yearParam ? Number.parseInt(yearParam, 10) : NaN;

    if (!yearParam || !Number.isInteger(year) || year < 2000 || year > 2100) {
      return NextResponse.json(
        { message: "O parâmetro year é obrigatório e deve ser um ano válido" },
        { status: 400 }
      );
    }

    const summary = await getYearlyAnalyticsSummary(year);
    return NextResponse.json({ summary }, { status: 200 });
  } catch (error) {
    console.error("Error fetching yearly analytics:", error);
    return NextResponse.json(
      { message: "Erro ao buscar análises anuais" },
      { status: 500 }
    );
  }
}
