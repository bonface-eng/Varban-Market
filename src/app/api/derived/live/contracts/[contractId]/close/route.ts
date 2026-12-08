import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { closeLiveDerivedContract } from "@/app/lib/server/derived-live-execution";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest, context: { params: Promise<{ contractId: string }> }) {
  try {
    const user = await verifyUser(req);
    const { contractId } = await context.params;
    if (!contractId || contractId.length > 160) return NextResponse.json({ error: "Invalid contract." }, { status: 400 });
    const result = await closeLiveDerivedContract(user.uid, contractId);
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "CONTRACT_NOT_FOUND") return NextResponse.json({ error: "Contract not found." }, { status: 404 });
    if (code === "NOT_LIVE_DERIVED") return NextResponse.json({ error: "Not a real-money Derived contract." }, { status: 400 });
    if (code === "CONTRACT_NOT_OPEN") return NextResponse.json({ error: "Contract is no longer open." }, { status: 409 });
    if (code === "CONTRACT_EXPIRED_USE_SETTLEMENT") return NextResponse.json({ error: "This contract has expired. Its final result is being settled from authoritative Deriv ticks.", code }, { status: 409 });
    if (code === "DERIV_EARLY_EXIT_QUOTE_UNAVAILABLE") return NextResponse.json({ error: "A fresh Deriv quote is unavailable. The contract remains open; please retry when the feed recovers.", code }, { status: 503 });
    console.error("[Derived live close API]", error);
    return NextResponse.json({ error: "Live close service unavailable." }, { status: 503 });
  }
}
