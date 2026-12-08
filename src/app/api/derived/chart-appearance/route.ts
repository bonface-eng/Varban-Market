import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminDocument } from "@/app/lib/server/firestore-admin-rest";
import { DEFAULT_DERIVED_CHART_APPEARANCE, isDerivedChartDesignId } from "@/app/lib/derived-chart-appearance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const stored = await getAdminDocument("systemSettings/derivedChartAppearance");
    const appearance = {
      enabled: typeof stored?.enabled === "boolean" ? stored.enabled : DEFAULT_DERIVED_CHART_APPEARANCE.enabled,
      designId: isDerivedChartDesignId(stored?.designId) ? stored.designId : DEFAULT_DERIVED_CHART_APPEARANCE.designId,
    };
    return NextResponse.json(appearance, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Derived chart appearance]", error);
    return NextResponse.json({ error: "Chart appearance is temporarily unavailable." }, { status: 503 });
  }
}
