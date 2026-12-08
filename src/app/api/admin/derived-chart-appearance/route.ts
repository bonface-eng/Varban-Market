import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { createAdminDocument, getAdminDocument, setAdminDocument } from "@/app/lib/server/firestore-admin-rest";
import { DEFAULT_DERIVED_CHART_APPEARANCE, isDerivedChartDesignId } from "@/app/lib/derived-chart-appearance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const stored = await getAdminDocument("systemSettings/derivedChartAppearance");
    return NextResponse.json({
      enabled: typeof stored?.enabled === "boolean" ? stored.enabled : DEFAULT_DERIVED_CHART_APPEARANCE.enabled,
      designId: isDerivedChartDesignId(stored?.designId) ? stored.designId : DEFAULT_DERIVED_CHART_APPEARANCE.designId,
      updatedAt: stored?.updatedAt || null,
      updatedBy: stored?.updatedBy || null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin derived chart appearance GET]", error);
    return NextResponse.json({ error: "Chart appearance settings could not be loaded." }, { status: 503 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.enabled !== "boolean" || !isDerivedChartDesignId(body.designId)) {
      return NextResponse.json({ error: "Choose a supported chart design and switch state." }, { status: 400 });
    }
    const now = Date.now();
    const current = await getAdminDocument("systemSettings/derivedChartAppearance");
    const next = {
      enabled: body.enabled,
      designId: body.designId,
      version: Number(current?.version || 0) + 1,
      updatedAt: now,
      updatedBy: admin.uid,
    };
    await setAdminDocument("systemSettings/derivedChartAppearance", next);
    await createAdminDocument("adminLogs", {
      category: "platform_configuration",
      timestamp: new Date(now),
      adminEmail: admin.email,
      adminUid: admin.uid,
      actionType: "DERIVED_CHART_APPEARANCE_PUBLISHED",
      targetUser: "--",
      details: { enabled: next.enabled, designId: next.designId, version: next.version },
      status: "Success",
    });
    return NextResponse.json({ ok: true, ...next }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin derived chart appearance PUT]", error);
    return NextResponse.json({ error: "Chart design could not be published." }, { status: 503 });
  }
}
