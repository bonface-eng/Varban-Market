import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getDerivActiveSymbols, getDerivContractsFor } from "@/app/lib/server/deriv-public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const symbol = new URL(req.url).searchParams.get("symbol");
    if (symbol) {
      const contracts = await getDerivContractsFor(symbol);
      return NextResponse.json({ source: "DERIV", symbol, contracts, checkedAt: Date.now() }, { headers: { "Cache-Control": "no-store" } });
    }
    const symbols = await getDerivActiveSymbols();
    const syntheticSymbols = symbols
      .filter(item => item.market === "synthetic_index")
      .map(item => ({
        symbol: item.underlying_symbol,
        name: item.underlying_symbol_name || item.underlying_symbol,
        market: item.market,
        subgroup: item.subgroup || null,
        submarket: item.submarket || null,
        exchangeIsOpen: item.exchange_is_open === 1,
        tradingSuspended: item.is_trading_suspended === 1,
        pipSize: item.pip_size ?? null,
      }));
    return NextResponse.json({
      source: "DERIV",
      symbols: syntheticSymbols,
      syntheticCount: syntheticSymbols.length,
      totalAvailable: symbols.length,
      checkedAt: Date.now(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : "DERIV_CATALOGUE_UNAVAILABLE";
    console.error("[Deriv catalogue]", message);
    return NextResponse.json({ error: "Deriv market catalogue is temporarily unavailable.", code: message.split(":")[0] }, { status: 503 });
  }
}
