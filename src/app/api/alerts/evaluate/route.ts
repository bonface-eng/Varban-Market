import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { evaluateUserPriceAlerts, isServerPushReady } from "@/app/lib/server/price-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }
    const summary = await evaluateUserPriceAlerts(user.uid);
    return NextResponse.json({ ok: true, ...summary, timestamp: Date.now() });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[Price Alerts Evaluate POST]", error);
    return NextResponse.json({ error: "Could not evaluate price alerts." }, { status: 500 });
  }
}
