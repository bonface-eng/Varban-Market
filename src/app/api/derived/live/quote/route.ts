import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getVarbanDerivedProposal, type VarbanDerivedContract, type VarbanDerivedSide } from "@/app/lib/server/deriv-public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const contractTypes: VarbanDerivedContract[] = ["RISE_FALL", "EVEN_ODD", "MATCHES_DIFFERS", "OVER_UNDER", "RESET_CALL_PUT"];
const sides: VarbanDerivedSide[] = ["RISE", "FALL", "EVEN", "ODD", "MATCHES", "DIFFERS", "OVER", "UNDER", "RESET_CALL", "RESET_PUT"];

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const query = new URL(req.url).searchParams;
    const symbol = query.get("symbol") || "";
    const type = query.get("type") as VarbanDerivedContract;
    const side = query.get("side") as VarbanDerivedSide;
    const digit = Number(query.get("digit") || "0");
    const stake = Number(query.get("stake") || "1");
    const duration = Number(query.get("duration") || "1");
    const unit = query.get("unit") || "ticks";
    if (!contractTypes.includes(type) || !sides.includes(side) || !["ticks", "m", "h"].includes(unit)) {
      return NextResponse.json({ error: "Invalid Derived contract selection." }, { status: 400 });
    }
    const proposal = await getVarbanDerivedProposal({
      symbol, type, side, digit, stake, duration,
      unit: unit as "ticks" | "m" | "h", currency: "USD",
    });
    return NextResponse.json(proposal, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message.split(":")[0] : "DERIV_PROPOSAL_UNAVAILABLE";
    const status = code === "DERIV_CONTRACT_NOT_OFFERED" || code === "DERIV_DURATION_NOT_OFFERED" ? 409 : 503;
    console.error("[Deriv live proposal]", error);
    return NextResponse.json({ error: "Deriv could not price this contract.", code }, { status });
  }
}
