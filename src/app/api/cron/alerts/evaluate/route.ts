import { NextRequest, NextResponse } from "next/server";
import { evaluateAllActivePriceAlerts, isServerPushReady } from "@/app/lib/server/price-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");

  if (!secret) {
    return NextResponse.json({ error: "Price alert schedule is not configured." }, { status: 503 });
  }
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isServerPushReady()) {
    return NextResponse.json({ error: "Firebase Admin SDK is not configured." }, { status: 503 });
  }

  try {
    const summary = await evaluateAllActivePriceAlerts(200);
    return NextResponse.json({
      ok: true,
      ...summary,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("[Cron Price Alerts] Error:", error);
    return NextResponse.json({ error: "Price alert evaluation failed." }, { status: 500 });
  }
}
