import { NextRequest, NextResponse } from "next/server";
import { processStopOuts } from "@/app/lib/server/trading/live-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stop-Out Monitoring Worker.
 * Periodically scans open live positions to enforce SL/TP levels.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");

  if (!secret) return NextResponse.json({ error: "Stop-out schedule is not configured." }, { status: 503 });
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await processStopOuts();
    return NextResponse.json({
      ok: true,
      ...result,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error("[Cron Stop-Out] Error:", error);
    return NextResponse.json({ error: "Stop-out processing failed" }, { status: 500 });
  }
}
