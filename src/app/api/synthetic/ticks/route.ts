import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getPriceRange, DEFAULT_SYNTHETIC_CONFIGS } from "@/app/lib/synthetic/engine";
import { settleDueDerivedContracts } from "@/app/lib/server/derived-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Synthetic Tick Feed API.
 * Delivers deterministic, server-generated prices to signed-in users.
 */

const SECRET = process.env.SYNTHETIC_ENGINE_SECRET || "varban_institutional_matching_engine_v4_secret_key";

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);

    const { searchParams } = new URL(req.url);
    const symbol = searchParams.get("symbol");
    const fromRaw = searchParams.get("from") ?? "0";
    const countRaw = searchParams.get("count") ?? "100";
    const fromTick = Number(fromRaw);
    const count = Number(countRaw);
    if (!Number.isSafeInteger(fromTick) || !Number.isInteger(count) || count < 1 || count > 900) {
      return NextResponse.json({ error: "Invalid tick range." }, { status: 400 });
    }
    if (!symbol) return NextResponse.json({ error: "Symbol required" }, { status: 400 });

    const config = DEFAULT_SYNTHETIC_CONFIGS[symbol];
    if (!config || !config.active) return NextResponse.json({ error: "Market not found" }, { status: 404 });

    const currentTick = Math.floor(Date.now() / config.tickMs);
    const startTick = Math.max(config.anchorTick, Math.min(fromTick, currentTick));
    const ticks = getPriceRange(SECRET, config, startTick, count).filter(t => t.tick <= currentTick);

    // Authenticated tick polling wakes settlement for due DEMO contracts.
    let settledContracts = 0;
    try {
      settledContracts = await settleDueDerivedContracts(user.uid, symbol, SECRET, currentTick, 30);
    } catch (settlementError) {
      console.error("[Synthetic tick settlement wake]", settlementError);
      // Keep delivering deterministic ticks; the scheduled settlement worker retries independently.
    }

    return NextResponse.json({
      symbol,
      currentTick,
      market: { volatility: config.volatility, tickMs: config.tickMs, driftPerHour: config.driftPerHour },
      settledContracts,
      ticks,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[Synthetic API Error]:", e);
    return NextResponse.json({ error: "Feed node unreachable" }, { status: 500 });
  }
}
