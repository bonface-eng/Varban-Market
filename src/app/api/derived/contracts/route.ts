import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { verifyAdminIdentity, verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { DEFAULT_SYNTHETIC_CONFIGS, getPriceAtTick } from "@/app/lib/synthetic/engine";
import { getMarketPricingConfig } from "@/app/lib/synthetic/algorithms/market-selector";
import { evaluateContractRisk } from "@/app/lib/synthetic/algorithms/risk-manager";
import { quoteForMarket } from "@/app/lib/synthetic/algorithms/house-edge";
import { createAlgorithmAuditEvent } from "@/app/lib/synthetic/algorithms/audit-log";
import { rejectNonDemoDerivedExecution } from "@/app/lib/synthetic/algorithms/derived-execution-policy";
import { isOfferable, winChance, type ContractType, type ContractSide, type DurationUnit } from "@/app/lib/synthetic/derived-contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SECRET = process.env.SYNTHETIC_ENGINE_SECRET || "varban_institutional_matching_engine_v4_secret_key";
const INITIAL_PRACTICE_BALANCE = 10_000;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const sideMap: Record<ContractType, ContractSide[]> = {
  RISE_FALL: ["RISE", "FALL"],
  EVEN_ODD: ["EVEN", "ODD"],
  MATCHES_DIFFERS: ["MATCHES", "DIFFERS"],
  OVER_UNDER: ["OVER", "UNDER"],
  RESET_CALL_PUT: ["RESET_CALL", "RESET_PUT"],
};

function durationMs(duration: number, unit: DurationUnit, tickMs: number) {
  return unit === "ticks" ? duration * tickMs : duration * (unit === "m" ? 60_000 : 3_600_000);
}

export async function POST(req: NextRequest) {
  try {
    let isAdmin = false;
    let user;
    try {
      user = await verifyAdminIdentity(req);
      isAdmin = true;
    } catch {
      user = await verifyUser(req);
    }

    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid contract request." }, { status: 400 });
    const liveModeError = rejectNonDemoDerivedExecution(body);
    if (liveModeError) return NextResponse.json({ error: liveModeError }, { status: 403 });
    
    const symbol = String(body.symbol || "");
    const type = body.type as ContractType;
    const side = body.side as ContractSide;
    const digit = Number(body.digit);
    const stake = Number(body.stake);
    const duration = Number(body.duration);
    const unit = body.unit as DurationUnit;
    // Strategy fields are audit provenance only. They never determine price,
    // contract outcome, payout, or settlement.
    const strategyId = typeof body.strategyId === "string" && /^[A-Za-z0-9:_-]{1,80}$/.test(body.strategyId)
      ? body.strategyId : null;
    const signal = body.signal === "BUY" || body.signal === "SELL" ? body.signal : null;
    const signalPriceValue = Number(body.signalPrice);
    const signalPrice = Number.isFinite(signalPriceValue) && signalPriceValue > 0 ? signalPriceValue : null;

    const market = DEFAULT_SYNTHETIC_CONFIGS[symbol];
    if (!market?.active || !market.allowTrades) return NextResponse.json({ error: "This derived market is unavailable." }, { status: 404 });
    
    const minStake = isAdmin ? 0.1 : market.minStake;
    if (!Number.isFinite(stake) || stake < minStake) return NextResponse.json({ error: `The minimum stake for this market is $${minStake}.` }, { status: 400 });
    
    if (!sideMap[type]?.includes(side) || !isOfferable(side, digit)) return NextResponse.json({ error: "Invalid contract selection." }, { status: 400 });
    if (!Number.isFinite(digit) || digit < 0 || digit > 9 || !Number.isInteger(digit)) return NextResponse.json({ error: "Choose a digit from 0 to 9." }, { status: 400 });
    if (!Number.isFinite(duration) || duration < 1 || !Number.isInteger(duration)) return NextResponse.json({ error: "Duration must be a valid positive number." }, { status: 400 });
    if (!["ticks", "m"].includes(unit)) return NextResponse.json({ error: "Unsupported contract duration." }, { status: 400 });

    const now = Date.now();
    const currentTick = Math.floor(now / market.tickMs);
    const entryPrice = getPriceAtTick(SECRET, market, currentTick);
    const probability = winChance(side, digit);
    const quote = quoteForMarket(symbol, stake, probability);
    const contractId = `VRB-${randomUUID()}`;
    const finalTicks = durationTicks(duration, unit, market.tickMs);
    const finalTick = currentTick + finalTicks;
    
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const positionRef = userRef.collection("positions").doc(contractId);
    const settlementQueueRef = db.collection("derivedDemoSettlementQueue").doc(contractId);
    const riskRef = db.doc(`derivedMarketRisk/${symbol}`);

    const result = await db.runTransaction(async tx => {
      const [userSnap, riskSnap] = await Promise.all([tx.get(userRef), tx.get(riskRef)]);
      
      const userData = userSnap.exists ? userSnap.data()! : {
        balance: 0,
        equity: 0,
        demoBalance: INITIAL_PRACTICE_BALANCE,
        currency: "USD",
        profile: { email: user.email, createdAt: new Date().toISOString() },
        status: { role: "Trader", verificationStatus: "Not Verified", createdAt: new Date().toISOString() }
      };

      const balance = Number.isFinite(Number(userData.demoBalance)) ? Number(userData.demoBalance) : INITIAL_PRACTICE_BALANCE;
      if (stake > balance) throw new Error("INSUFFICIENT_BALANCE");
      
      const exposure = riskSnap.exists ? riskSnap.data()! : { openContracts: 0, openStake: 0, openLiability: 0 };
      const nextBalance = round2(balance - stake);
      const audit = createAlgorithmAuditEvent({
        event: "CONTRACT_ACCEPTED", symbol, contractId, timestamp: now,
        details: { stake, grossPayout: quote.grossPayout, entryTick: currentTick, isAdmin, strategyId, signal, signalPrice },
      });

      tx.create(settlementQueueRef, { uid: user.uid, contractId, symbol, state: "PENDING", dueAt: finalTick * market.tickMs, createdAt: now, updatedAt: now });
      tx.set(positionRef, {
        id: contractId, instrument: symbol, vector: side, kind: "DERIVED", isDemo: true, status: "Open",
        timestamp: now, stake, entryPrice, type, side, digit, multiplier: quote.grossMultiplier, payout: quote.grossPayout,
        entryTick: currentTick, entryTime: now, duration, unit, finalTick,
        algorithmAudit: [audit], strategyId, signal, signalPrice,
        pricing: { mode: 'DEMO_PRACTICE' }
      });
      tx.set(userRef, { ...userData, demoBalance: nextBalance, demoBalanceUpdatedAt: now }, { merge: true });
      tx.set(riskRef, {
        symbol, openContracts: Number(exposure.openContracts || 0) + 1,
        openStake: round2(Number(exposure.openStake || 0) + stake),
        openLiability: round2(Number(exposure.openLiability || 0) + quote.grossPayout),
        updatedAt: now,
      }, { merge: true });
      return { balance: nextBalance, contract: { id: contractId, symbol, type, side, digit, stake, status: "OPEN" } };
    });

    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : "The server could not place this contract.";
    console.error("[Derived contract API]", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function durationTicks(duration: number, unit: DurationUnit, tickMs: number) {
  const ms = unit === "ticks" ? duration * tickMs : duration * (unit === "m" ? 60_000 : 3_600_000);
  return Math.max(1, Math.round(ms / tickMs));
}
