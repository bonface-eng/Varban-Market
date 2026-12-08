import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { createAlgorithmAuditEvent } from "@/app/lib/synthetic/algorithms/audit-log";
import { DEFAULT_SYNTHETIC_CONFIGS } from "@/app/lib/synthetic/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const round2 = (n: number) => Math.round(n * 100) / 100;
const EARLY_EXIT_REFUND = 0.35;

export async function POST(req: NextRequest, context: { params: Promise<{ contractId: string }> }) {
  try {
    const user = await verifyUser(req);
    const { contractId } = await context.params;
    if (!contractId || contractId.length > 160) return NextResponse.json({ error: "Invalid contract." }, { status: 400 });

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const positionRef = userRef.collection("positions").doc(contractId);
    const initialPosition = (await positionRef.get()).data();
    const symbol = initialPosition?.instrument;
    if (typeof symbol !== "string") return NextResponse.json({ error: "Contract not found." }, { status: 404 });
    const market = DEFAULT_SYNTHETIC_CONFIGS[symbol];
    if (!market) return NextResponse.json({ error: "Contract market is unavailable." }, { status: 409 });
    const riskRef = db.doc(`derivedMarketRisk/${symbol}`);
    const settlementQueueRef = db.collection("derivedDemoSettlementQueue").doc(contractId);

    const result = await db.runTransaction(async tx => {
      const [positionSnap, userSnap, riskSnap, queueSnap] = await Promise.all([tx.get(positionRef), tx.get(userRef), tx.get(riskRef), tx.get(settlementQueueRef)]);
      if (!positionSnap.exists || !userSnap.exists) throw new Error("NOT_FOUND");
      const p = positionSnap.data()!;
      if (p.kind !== "DERIVED" || p.isDemo !== true) throw new Error("NOT_DERIVED");
      if (p.status !== "Open") throw new Error("ALREADY_CLOSED");
      const duration = Number(p.duration || 1);
      const durationMs = p.unit === "ticks" ? duration * market.tickMs : duration * (p.unit === "m" ? 60_000 : 3_600_000);
      const finalTick = Number(p.finalTick || (Number(p.entryTick) + Math.max(1, Math.round(durationMs / market.tickMs))));
      const currentTick = Math.floor(Date.now() / market.tickMs);
      if (currentTick >= finalTick) throw new Error("CONTRACT_EXPIRED_USE_SETTLEMENT");
      const stake = Number(p.stake);
      const refund = round2(stake * EARLY_EXIT_REFUND);
      const account = userSnap.data() || {};
      const balance = Number.isFinite(Number(account.demoBalance)) ? Number(account.demoBalance) : 10_000;
      let risk = riskSnap.exists ? riskSnap.data()! : {};
      if (!riskSnap.exists) {
        const legacyOpen = await tx.get(db.collectionGroup("positions").where("status", "==", "Open"));
        risk = legacyOpen.docs.reduce((total, doc) => {
          const position = doc.data();
          if (doc.ref.path === positionRef.path || position.kind !== "DERIVED" || position.instrument !== symbol) return total;
          return {
            openContracts: Number(total.openContracts || 0) + 1,
            openStake: round2(Number(total.openStake || 0) + Number(position.stake || 0)),
            openLiability: round2(Number(total.openLiability || 0) + Number(position.payout || 0)),
          };
        }, { openContracts: 0, openStake: 0, openLiability: 0 });
      }
      const now = Date.now();
      if (queueSnap.exists && queueSnap.data()?.state === "PENDING") tx.update(settlementQueueRef, { state: "CLOSED_EARLY", completedAt: now, updatedAt: now });
      tx.update(positionRef, {
        status: "Closed", result: "CLOSED_EARLY", earlyExit: true,
        exitPrice: Number(p.entryPrice), profit: round2(refund - stake),
        closedAt: now, closeReason: "Closed early by user",
        settlementAudit: createAlgorithmAuditEvent({
          event: "CONTRACT_SETTLED", symbol, contractId, timestamp: now,
          details: { result: "CLOSED_EARLY", stake, refund, pnl: round2(refund - stake) },
        }),
      });
      tx.set(userRef, { demoBalance: round2(balance + refund), demoBalanceUpdatedAt: now }, { merge: true });
      tx.set(riskRef, {
        symbol,
        openContracts: Math.max(0, Number(risk.openContracts || 0) - 1),
        openStake: round2(Math.max(0, Number(risk.openStake || 0) - stake)),
        openLiability: round2(Math.max(0, Number(risk.openLiability || 0) - Number(p.payout || 0))),
        updatedAt: now,
      }, { merge: true });
      return { balance: round2(balance + refund), refund };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "NOT_FOUND") return NextResponse.json({ error: "Contract not found." }, { status: 404 });
    if (code === "NOT_DERIVED") return NextResponse.json({ error: "This is not a Derived practice contract." }, { status: 400 });
    if (code === "ALREADY_CLOSED") return NextResponse.json({ error: "This contract is already closed." }, { status: 409 });
    if (code === "CONTRACT_EXPIRED_USE_SETTLEMENT") return NextResponse.json({ error: "This contract has reached expiry. Its final result is being settled from the market tick feed.", code }, { status: 409 });
    console.error("[Derived early close API]", error);
    return NextResponse.json({ error: "The server could not close this contract." }, { status: 500 });
  }
}
