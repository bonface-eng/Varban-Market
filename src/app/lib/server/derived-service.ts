import "server-only";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { DEFAULT_SYNTHETIC_CONFIGS, getPriceAtTick } from "@/app/lib/synthetic/engine";
import { didWin, type ContractType, type ContractSide, type DurationUnit } from "@/app/lib/synthetic/derived-contracts";
import { createAlgorithmAuditEvent } from "@/app/lib/synthetic/algorithms/audit-log";

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function settleDueDerivedContracts(uid: string, symbol: string, secret: string, currentTick: number, batchLimit = 30) {
  const market = DEFAULT_SYNTHETIC_CONFIGS[symbol];
  if (!market) return 0;
  const db = getAdminFirestore();
  const userRef = db.doc(`users/${uid}`);
  const riskRef = db.doc(`derivedMarketRisk/${symbol}`);
  const now = Date.now();
  let due = await db.collection("derivedDemoSettlementQueue")
    .where("uid", "==", uid).where("symbol", "==", symbol)
    .where("state", "==", "PENDING").where("dueAt", "<=", now)
    .orderBy("dueAt", "asc").limit(Math.max(1, Math.min(30, batchLimit))).get();

  // Bounded per-account compatibility backfill for demo contracts opened before
  // the durable queue was introduced. Never scan the global positions group.
  if (due.empty) {
    const legacyDue = await userRef.collection("positions")
      .where("status", "==", "Open").where("kind", "==", "DERIVED")
      .where("isDemo", "==", true).where("instrument", "==", symbol)
      .where("finalTick", "<=", currentTick).orderBy("finalTick", "asc").limit(Math.max(1, Math.min(30, batchLimit))).get();
    if (!legacyDue.empty) {
      const batch = db.batch();
      for (const position of legacyDue.docs) {
        const data = position.data();
        batch.set(db.collection("derivedDemoSettlementQueue").doc(position.id), {
          uid, contractId: position.id, symbol, state: "PENDING",
          dueAt: Number(data.finalTick) * market.tickMs, createdAt: now, updatedAt: now,
        }, { merge: true });
      }
      await batch.commit();
      due = await db.collection("derivedDemoSettlementQueue")
        .where("uid", "==", uid).where("symbol", "==", symbol)
        .where("state", "==", "PENDING").where("dueAt", "<=", now)
        .orderBy("dueAt", "asc").limit(Math.max(1, Math.min(30, batchLimit))).get();
    }
  }

  let settled = 0;
  for (const item of due.docs) {
    const positionRef = userRef.collection("positions").doc(String(item.data().contractId || item.id));
    const queueRef = item.ref;
    const didSettle = await db.runTransaction(async tx => {
      const [positionSnap, userSnap, riskSnap, queueSnap] = await Promise.all([
        tx.get(positionRef), tx.get(userRef), tx.get(riskRef), tx.get(queueRef),
      ]);
      if (!queueSnap.exists || queueSnap.data()?.state !== "PENDING" || Number(queueSnap.data()?.dueAt || Infinity) > Date.now()) return false;
      if (!positionSnap.exists || !userSnap.exists) {
        tx.update(queueRef, { state: "DEAD", lastError: "POSITION_OR_ACCOUNT_MISSING", completedAt: Date.now(), updatedAt: Date.now() });
        return false;
      }
      const p = positionSnap.data()!;
      if (p.status !== "Open" || p.kind !== "DERIVED" || p.isDemo !== true || p.instrument !== symbol) {
        tx.update(queueRef, { state: "STALE", lastError: "POSITION_NOT_SETTLEABLE", completedAt: Date.now(), updatedAt: Date.now() });
        return false;
      }
      const duration = Number(p.duration);
      const unit = p.unit as DurationUnit;
      const durationInMs = unit === "ticks" ? duration * market.tickMs : duration * (unit === "m" ? 60_000 : 3_600_000);
      const finalTick = Number(p.finalTick || (Number(p.entryTick) + Math.max(1, Math.round(durationInMs / market.tickMs))));
      if (currentTick < finalTick) return false;

      const exitPrice = getPriceAtTick(secret, market, finalTick);
      const resetTick = p.type === "RESET_CALL_PUT" ? Number(p.resetTick || (Number(p.entryTick) + Math.max(1, Math.round((finalTick - Number(p.entryTick)) / 2)))) : null;
      const resetPrice = resetTick ? getPriceAtTick(secret, market, resetTick) : null;
      const won = didWin({
        type: p.type as ContractType, side: p.side as ContractSide, digit: Number(p.digit || 0),
        entryPrice: Number(p.entryPrice), resetPrice, exitPrice,
      });
      const stake = Number(p.stake);
      const grossPayout = won ? Number(p.payout) : 0;
      const pnl = round2(grossPayout - stake);
      const account = userSnap.data() || {};
      const balance = Number.isFinite(Number(account.demoBalance)) ? Number(account.demoBalance) : 10_000;
      let risk = riskSnap.exists ? riskSnap.data()! : {};
      if (!riskSnap.exists) {
        // Rare legacy repair: only inspect this account and instrument, with a hard cap.
        // The flag makes any truncated reconstruction visible for later reconciliation.
        const legacyOpen = await tx.get(userRef.collection("positions")
          .where("status", "==", "Open").where("kind", "==", "DERIVED")
          .where("isDemo", "==", true).where("instrument", "==", symbol).limit(100));
        risk = legacyOpen.docs.reduce((total: any, positionDoc) => {
          const position = positionDoc.data();
          return {
            openContracts: Number(total.openContracts || 0) + 1,
            openStake: round2(Number(total.openStake || 0) + Number(position.stake || 0)),
            openLiability: round2(Number(total.openLiability || 0) + Number(position.payout || 0)),
          };
        }, { openContracts: 0, openStake: 0, openLiability: 0, riskBackfillTruncated: legacyOpen.size === 100 });
      }
      tx.update(queueRef, { state: "SETTLED", completedAt: Date.now(), updatedAt: Date.now() });
      tx.update(positionRef, {
        status: "Closed", result: won ? "WON" : "LOST", exitPrice, resetPrice,
        resetTick, profit: pnl, closedAt: Date.now(),
        closeReason: won ? "Contract settled by server engine" : "Contract expired",
        settlementAudit: createAlgorithmAuditEvent({
          event: "CONTRACT_SETTLED", symbol, contractId: p.id, timestamp: Date.now(),
          details: { result: won ? "WON" : "LOST", stake, grossPayout, pnl, finalTick },
        }),
      });
      tx.set(userRef, { demoBalance: round2(balance + grossPayout), demoBalanceUpdatedAt: Date.now() }, { merge: true });
      tx.set(riskRef, {
        symbol,
        openContracts: Math.max(0, Number(risk.openContracts || 0) - 1),
        openStake: round2(Math.max(0, Number(risk.openStake || 0) - stake)),
        openLiability: round2(Math.max(0, Number(risk.openLiability || 0) - Number(p.payout || 0))),
        ...(risk.riskBackfillTruncated ? { riskBackfillTruncated: true } : {}),
        updatedAt: Date.now(),
      }, { merge: true });
      return true;
    });
    if (didSettle) settled += 1;
  }
  return settled;
}
