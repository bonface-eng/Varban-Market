import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { advanceVSMIMarket } from "@/app/lib/server/vsmi-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * First-party Varban Synthetic Market Indices feed.
 * This endpoint never proxies, imports or falls back to a third-party feed.
 * Read-only pilot feed: execution remains disabled pending independent validation.
 */
export async function GET(request: NextRequest) {
  try {
    await verifyUser(request);
    const params = new URL(request.url).searchParams;
    const symbol = params.get("symbol") || "VSMI-10";
    const result = await advanceVSMIMarket(symbol);
    return NextResponse.json({
      ...result,
      source: "VARBAN_VSMI",
      modelVersion: "VSMI-RSJ-1.0",
      ticks: result.ticks.map(({ variance: _internalVariance, regime: _internalRegime, jumpIntensity: _internalJumpIntensity, ...tick }) => tick),
      feedStatus: result.caughtUp ? "connected" : "catching_up",
      generatedAt: Date.now(),
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const code = error instanceof Error ? error.message : "VSMI_FEED_UNAVAILABLE";
    const status = code === "VSMI_MARKET_NOT_FOUND" ? 404 : 503;
    console.error("[VSMI feed]", code);
    return NextResponse.json({
      error: status === 404 ? "VSMI market not found." : "The Varban synthetic feed is currently unavailable.",
      code,
      source: "VARBAN_VSMI",
      tradingEnabled: false,
    }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
