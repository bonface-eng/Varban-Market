import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { DEFAULT_SYNTHETIC_CONFIGS } from "@/app/lib/synthetic/engine";
import { getMarketPricingConfig } from "@/app/lib/synthetic/algorithms/market-selector";
import { quoteForMarket } from "@/app/lib/synthetic/algorithms/house-edge";
import { isOfferable, winChance, type ContractSide } from "@/app/lib/synthetic/derived-contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sides: ContractSide[] = ["RISE", "FALL", "EVEN", "ODD", "MATCHES", "DIFFERS", "OVER", "UNDER", "RESET_CALL", "RESET_PUT"];

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const { searchParams } = new URL(req.url);
    const symbol = searchParams.get("symbol") || "";
    const side = searchParams.get("side") as ContractSide;
    const digit = Number(searchParams.get("digit") || "0");
    const stake = Number(searchParams.get("stake") || "1");
    if (!DEFAULT_SYNTHETIC_CONFIGS[symbol]?.active) return NextResponse.json({ error: "Market not found." }, { status: 404 });
    if (!sides.includes(side) || !Number.isInteger(digit) || digit < 0 || digit > 9 || !isOfferable(side, digit)) {
      return NextResponse.json({ error: "Invalid contract selection." }, { status: 400 });
    }
    if (!Number.isFinite(stake) || stake <= 0 || stake > 5_000) return NextResponse.json({ error: "Stake is outside the quote limits." }, { status: 400 });
    const probability = winChance(side, digit);
    const quote = quoteForMarket(symbol, stake, probability);
    const market = getMarketPricingConfig(symbol);
    return NextResponse.json({ symbol, side, digit, stake, quote, market: { tier: market.tier, houseEdge: market.houseEdge, maxStake: market.maxStake, maxOpenLiability: market.maxOpenLiability, maxOpenContracts: market.maxOpenContracts } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Derived quote API]", error);
    return NextResponse.json({ error: "The pricing service is unavailable." }, { status: 500 });
  }
}
