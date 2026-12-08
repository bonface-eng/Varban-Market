import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getVarbanDerivedProposal } from "@/app/lib/server/deriv-public-api";
import type { ContractSide, ContractType, DurationUnit } from "@/app/lib/synthetic/derived-contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const query = new URL(req.url).searchParams;
    const symbol = query.get("symbol") || "";
    const type = (query.get("type") || "") as ContractType;
    const side = (query.get("side") || "") as ContractSide;
    const digit = Number(query.get("digit") || 0);
    const stake = Number(query.get("stake"));
    const duration = Number(query.get("duration"));
    const unit = (query.get("unit") || "") as DurationUnit;
    if (!symbol || !type || !side || !Number.isInteger(digit) || digit < 0 || digit > 9 ||
        !Number.isFinite(stake) || stake < 1 || stake > 1_000_000 || !Number.isInteger(duration) || duration < 1 ||
        !["ticks", "s", "m", "h", "d"].includes(unit)) {
      return NextResponse.json({ error: "Invalid Deriv proposal terms." }, { status: 400 });
    }
    const proposal = await getVarbanDerivedProposal({
      symbol, type, side, digit, stake, duration, unit, currency: "USD",
    });
    const now = Date.now();
    const quoteId = "DQV-" + randomUUID();
    const expiresAt = now + 5_000;
    const db = getAdminFirestore();
    const expired = await db.collection("derivedLiveProposals").where("expiresAt", "<=", now).limit(100).get();
    if (!expired.empty) {
      const cleanup = db.batch();
      expired.docs.forEach(document => cleanup.delete(document.ref));
      await cleanup.commit();
    }
    await db.collection("derivedLiveProposals").doc(quoteId).create({
      ...proposal, quoteId, uid: user.uid,
      terms: { symbol, type, side, digit, stake, duration, unit },
      status: "AVAILABLE", createdAt: now, expiresAt,
    });
    const grossPayout = Number(proposal.payout);
    const askPrice = Number(proposal.askPrice);
    return NextResponse.json({
      provider: "DERIV", quoteId, proposalId: proposal.proposalId,
      symbol, type, side, digit, stake, duration, unit,
      askPrice, payout: grossPayout, spot: proposal.spot, spotTime: proposal.spotTime,
      pipSize: proposal.pipSize, longcode: proposal.longcode,
      quotedAt: proposal.quotedAt, expiresAt,
      quote: {
        grossMultiplier: grossPayout / askPrice,
        grossPayout,
        netProfit: grossPayout - askPrice,
      },
      market: { houseEdge: null },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "DERIV_PROPOSAL_UNAVAILABLE";
    console.error("[Deriv live proposal]", error);
    const clientErrors = ["DERIV_SYMBOL_NOT_SYNTHETIC_OR_UNAVAILABLE", "DERIV_CONTRACT_NOT_OFFERED", "DERIV_DURATION_NOT_OFFERED", "DERIV_PROPOSAL_OUT_OF_POLICY", "DERIV_PROPOSAL_RESPONSE_INVALID", "DERIV_ENTRY_TICK_STALE"];
    return NextResponse.json({ error: code }, { status: clientErrors.includes(code) ? 409 : 503 });
  }
}
