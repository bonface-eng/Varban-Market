import "server-only";
import { randomUUID } from "node:crypto";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { AVAILABLE_INSTRUMENTS } from "@/app/lib/instruments";
import { getStandardReferenceTick } from "./execution-venue";
import { buildHouseExecutableQuote, houseTreasuryReadinessBlockers } from "./house-liquidity-pricing";
import { evaluateExecutionReadiness } from "./execution-readiness";

export async function createStandardHouseQuote(symbol: string) {
  const instrument = AVAILABLE_INSTRUMENTS.find(item => item.symbol === symbol && item.category !== "Synthetic Indices" && item.executionEnabled !== false);
  if (!instrument) throw new Error("INSTRUMENT_UNSUPPORTED");
  const db = getAdminFirestore();
  const [platformSnap, controlSnap] = await Promise.all([
    db.doc("settings/platform").get(),
    db.doc("systemControls/execution").get(),
  ]);
  const platform = platformSnap.data() || {};
  const control = controlSnap.data() || {};
  const readiness = evaluateExecutionReadiness(control.readiness);
  if (control.enabled === false || control.killSwitchActive === true || !readiness.ready) {
    throw new Error("LIVE_UNAVAILABLE");
  }
  const spreadPolicy = {
    enabled: platform.houseLiquidityEnabled !== false && control.readiness?.mode !== "DISABLED",
    spreadBps: Number(platform.standardSpreadBps || platform.houseSpreadBps || 15),
    minSpreadBps: Number(platform.minHouseSpreadBps || 5),
    maxSpreadBps: Number(platform.maxHouseSpreadBps || 500),
    version: Math.max(1, Math.floor(Number(platform.spreadPolicyVersion || 1))),
  };
  const tick = await getStandardReferenceTick(symbol);
  if (!tick) throw new Error("REFERENCE_TICK_UNAVAILABLE");
  const quoteId = "HQ-" + randomUUID();
  const now = Date.now();
  const quote = buildHouseExecutableQuote({
    tick,
    expectedSymbol: symbol,
    spreadPolicy,
    quoteId,
    now,
  });
  const expiresAt = now + 5_000;
  await db.collection("standardLiveQuotes").doc(quoteId).create({
    ...quote,
    status: "AVAILABLE",
    expiresAt,
    instrumentCategory: instrument.category,
    createdAt: now,
  });
  return { ...quote, expiresAt };
}
