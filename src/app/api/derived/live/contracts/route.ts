import { NextRequest, NextResponse } from "next/server";
import { verifyAdminIdentity, verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createLiveDerivedContract } from "@/app/lib/server/derived-live-execution";
import type { ContractSide, ContractType, DurationUnit } from "@/app/lib/synthetic/derived-contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sideMap: Record<ContractType, ContractSide[]> = {
  RISE_FALL: ["RISE", "FALL"], EVEN_ODD: ["EVEN", "ODD"], MATCHES_DIFFERS: ["MATCHES", "DIFFERS"],
  OVER_UNDER: ["OVER", "UNDER"], RESET_CALL_PUT: ["RESET_CALL", "RESET_PUT"],
};

export async function POST(req: NextRequest) {
  try {
    let user: { uid: string };
    try { user = await verifyAdminIdentity(req); }
    catch { user = await verifyUser(req); }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid live contract request." }, { status: 400 });
    
    const symbol = String(body.symbol || "");
    const type = body.type as ContractType;
    const side = body.side as ContractSide;
    const digit = Number(body.digit);
    const stake = Number(body.stake);
    const duration = Number(body.duration);
    const unit = body.unit as DurationUnit;
    if (!symbol || !Number.isFinite(stake) || stake < 1 || stake > 1_000_000) return NextResponse.json({ error: "Stake must be at least $1." }, { status: 400 });

    if (!sideMap[type]?.includes(side) ||
        !Number.isInteger(digit) || digit < 0 || digit > 9 ||
        !Number.isInteger(duration) || duration < 1 || duration > 100_000 || !["ticks", "s", "m", "h", "d"].includes(unit)) {
      return NextResponse.json({ error: "Invalid contract selection or limits." }, { status: 400 });
    }
    const idempotencyKey = req.headers.get("idempotency-key") || "";
    const result = await createLiveDerivedContract({
      uid: user.uid, symbol, type, side, digit, stake, duration, unit, idempotencyKey,
      quoteId: body.quoteId, displayEntryTick: Number(body.displayEntryTick),
      automationId: body.automationId, strategyId: body.strategyId, signal: body.signal, signalPrice: body.signalPrice
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "DERIV_LIVE_UNAVAILABLE";
    console.error("[Derived live contract API]", error);
    const conflict = ["DERIV_PROPOSAL_REQUIRED", "DERIV_PROPOSAL_NOT_FOUND", "DERIV_PROPOSAL_STALE", "DERIV_CONTRACT_NOT_OFFERED", "DERIV_DURATION_NOT_OFFERED", "IDEMPOTENCY_CONFLICT"];
    const invalid = ["INVALID_STAKE", "INVALID_CONTRACT", "DERIV_TICK_DURATION_UNSUPPORTED", "DERIV_PROPOSAL_OUT_OF_POLICY"];
    return NextResponse.json({ error: code }, { status: conflict.includes(code) ? 409 : invalid.includes(code) ? 400 : code === "DERIV_SYMBOL_NOT_SYNTHETIC_OR_UNAVAILABLE" ? 404 : 503 });
  }
}
