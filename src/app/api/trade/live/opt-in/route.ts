
import { NextRequest, NextResponse } from "next/server";
import { verifyUser } from "@/app/lib/server/verify-admin";
import { setStandardLiveOptIn } from "@/app/lib/server/trading/live-orders";
import { liveErrorResponse } from "../_errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.enabled !== "boolean") return NextResponse.json({ error: "INVALID_ORDER" }, { status: 400 });
    const result = await setStandardLiveOptIn({
      uid: user.uid, enabled: body.enabled, riskAcknowledged: body.riskAcknowledged === true,
      disclosureVersion: typeof body.disclosureVersion === "string" ? body.disclosureVersion : undefined,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return liveErrorResponse(error, "Standard live opt-in");
  }
}
