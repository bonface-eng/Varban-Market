import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminDocument, commitMarketControlChange } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const controls = await getAdminDocument("settings/market_controls");
    return NextResponse.json({
      globalHalt: controls?.globalHalt === true,
      maintenanceMode: controls?.maintenanceMode === true,
      instrumentStatuses: controls?.instrumentStatuses || {},
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin market controls GET]", error);
    return NextResponse.json({ error: "Could not load market controls." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => ({}));
    const current = await getAdminDocument("settings/market_controls") || {};
    if (body.action === "global" && typeof body.halted === "boolean") {
      await commitMarketControlChange({ data: { globalHalt: body.halted }, actor: { email: admin.email, uid: admin.uid }, actionType: body.halted ? "GLOBAL_MARKET_HALT_ENABLED" : "GLOBAL_MARKET_HALT_DISABLED", details: { globalHalt: body.halted } });
    } else if (body.action === "instrument" && typeof body.symbol === "string" && /^[A-Za-z0-9_./-]{1,32}$/.test(body.symbol) && ["Open", "Closed"].includes(body.status)) {
      const statuses = { ...(current.instrumentStatuses || {}), [body.symbol]: body.status };
      await commitMarketControlChange({ data: { instrumentStatuses: statuses }, actor: { email: admin.email, uid: admin.uid }, actionType: "INSTRUMENT_STATUS_CHANGED", details: { symbol: body.symbol, status: body.status } });
    } else {
      return NextResponse.json({ error: "Invalid market control operation." }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin market controls POST]", error);
    return NextResponse.json({ error: "Could not update market controls." }, { status: 503 });
  }
}
