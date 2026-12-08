import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getDerivTickHistory } from "@/app/lib/server/deriv-public-api";
import { processDueLiveDerivedContracts } from "@/app/lib/server/derived-live-execution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const query = new URL(req.url).searchParams;
    const symbol = query.get("symbol") || "";
    const count = Number(query.get("count") || "100");
    if (!Number.isInteger(count) || count < 1 || count > 1000) {
      return NextResponse.json({ error: "Invalid tick count." }, { status: 400 });
    }
    const history = await getDerivTickHistory(symbol, { count, end: "latest" });
    const ticks = history.times.map((time, index) => ({
      tick: Number(time),
      price: Number(history.prices[index]),
      time: Number(time) * 1000,
    })).filter(tick => Number.isSafeInteger(tick.tick) && Number.isFinite(tick.price) && tick.price > 0 && tick.time > 0);
    if (!ticks.length) return NextResponse.json({ error: "Deriv has not returned recent ticks for this symbol." }, { status: 503 });

    // Market polling wakes the durable server worker. Contract outcomes are
    // still calculated from an independent authoritative Deriv history read.
    let settlementWorker = { settled: 0, retried: 0 };
    try {
      const result = await processDueLiveDerivedContracts({ limit: 5 });
      settlementWorker = { settled: result.settled, retried: result.retried };
    } catch (settlementError) {
      console.error("[Deriv tick settlement wake]", settlementError);
      // Tick delivery remains available while the minute cron retries settlement.
    }
    return NextResponse.json({
      source: "DERIV",
      symbol,
      ticks,
      latestTime: ticks[ticks.length - 1].time,
      checkedAt: Date.now(),
      settlementWorker: { settled: settlementWorker.settled, retried: settlementWorker.retried },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message.split(":")[0] : "DERIV_TICK_FEED_UNAVAILABLE";
    console.error("[Deriv tick feed]", error);
    return NextResponse.json({ error: "Deriv tick feed is unavailable.", code }, { status: 503 });
  }
}
