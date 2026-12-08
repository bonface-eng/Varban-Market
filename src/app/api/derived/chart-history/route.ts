import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getDerivCandleHistory, getDerivTickHistory } from "@/app/lib/server/deriv-public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_GRANULARITIES = new Set([0, 60, 120, 180, 300, 600, 900, 1800, 3600, 7200, 14400, 28800, 86400]);

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const query = new URL(req.url).searchParams;
    const symbol = query.get("symbol") || "";
    const count = Number(query.get("count") || "500");
    const granularity = Number(query.get("granularity") || "0");
    const startValue = query.get("start");
    const endValue = query.get("end");
    const start = startValue === null ? undefined : Number(startValue);
    const end = endValue === null || endValue === "latest" ? "latest" : Number(endValue);

    if (!Number.isInteger(count) || count < 1 || count > 1000 ||
        !Number.isInteger(granularity) || !ALLOWED_GRANULARITIES.has(granularity) ||
        (start !== undefined && (!Number.isSafeInteger(start) || start < 0)) ||
        (typeof end === "number" && (!Number.isSafeInteger(end) || end < 0))) {
      return NextResponse.json({ error: "Invalid chart history request." }, { status: 400 });
    }

    if (granularity === 0) {
      const history = await getDerivTickHistory(symbol, { count, start, end });
      return NextResponse.json({ source: "DERIV", symbol, history }, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const candles = await getDerivCandleHistory(symbol, { count, granularity, start, end });
    return NextResponse.json({ source: "DERIV", symbol, candles }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message.split(":")[0] : "DERIV_CHART_HISTORY_UNAVAILABLE";
    console.error("[Deriv chart history]", error);
    return NextResponse.json({ error: "Deriv chart history is unavailable.", code }, { status: 503 });
  }
}
