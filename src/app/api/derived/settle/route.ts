import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { DEFAULT_SYNTHETIC_CONFIGS } from "@/app/lib/synthetic/engine";
import { settleDueDerivedContracts } from "@/app/lib/server/derived-service";
import { processDueLiveDerivedContracts } from "@/app/lib/server/derived-live-execution";
import { runDurableDerivedAutomationWorker } from "@/app/lib/server/derived-automation-worker";
import { recordFirestoreUsage } from "@/app/lib/server/firestore-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const supplied = req.headers.get("authorization") || "";
  if (!secret) return NextResponse.json({ error: "Settlement schedule is not configured." }, { status: 503 });
  const expectedBytes = Buffer.from(`Bearer ${secret}`);
  const suppliedBytes = Buffer.from(supplied);
  if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const db = getAdminFirestore();
    const now = Date.now();
    const dueDemo = await db.collection("derivedDemoSettlementQueue")
      .where("state", "==", "PENDING").where("dueAt", "<=", now)
      .orderBy("dueAt", "asc").limit(30).get();
    await recordFirestoreUsage(db, { operation: "derived.demo_settlement.due_query", reads: dueDemo.size, metadata: { batchSize: dueDemo.size } });
    const accountMarkets = new Map<string, Map<string, number>>();
    for (const task of dueDemo.docs) {
      const data = task.data() || {};
      const uid = String(data.uid || "");
      const symbol = String(data.symbol || "");
      if (!uid || !DEFAULT_SYNTHETIC_CONFIGS[symbol]?.active) continue;
      if (!accountMarkets.has(uid)) accountMarkets.set(uid, new Map());
      const counts = accountMarkets.get(uid)!;
      counts.set(symbol, (counts.get(symbol) || 0) + 1);
    }

    let settledContracts = 0;
    let settledLiveContracts = 0;
    let liveWorker = { claimed: 0, settled: 0, retried: 0, deadLettered: 0 };
    let processedAccountMarkets = 0;
    const secretSeed = process.env.SYNTHETIC_ENGINE_SECRET || "varban_institutional_matching_engine_v4_secret_key";
    if (!secretSeed || secretSeed.length < 32) {
      return NextResponse.json({ error: "Synthetic engine seed is not configured." }, { status: 503 });
    }
    for (const [uid, symbols] of accountMarkets) {
      for (const [symbol, taskCount] of symbols) {
        const market = DEFAULT_SYNTHETIC_CONFIGS[symbol];
        const currentTick = Math.floor(Date.now() / market.tickMs);
        settledContracts += await settleDueDerivedContracts(uid, symbol, secretSeed, currentTick, taskCount);
        processedAccountMarkets += 1;
      }
    }

    liveWorker = await processDueLiveDerivedContracts({ limit: 30 });
    settledLiveContracts = liveWorker.settled;
    const liveAutomations = await runDurableDerivedAutomationWorker({ limit: 20 });

    return NextResponse.json({
      ok: true,
      dueDemoContracts: dueDemo.size,
      processedAccountMarkets,
      settledContracts,
      settledLiveContracts,
      liveWorker,
      liveAutomations,
      checkedAt: Date.now(),
    });
  } catch (error) {
    console.error("[Derived settlement cron]", error);
    return NextResponse.json({ error: "Scheduled settlement failed." }, { status: 500 });
  }
}
