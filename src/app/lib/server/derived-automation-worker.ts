import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { DEFAULT_SYNTHETIC_CONFIGS, getPriceRange } from "@/app/lib/synthetic/engine";
import { AUTOMATION_TEMPLATES, evaluateAutomation } from "@/app/lib/automations/catalog";
import { createLiveDerivedContract, ensureDerivedLiveReady, validateDerivedLiveApproval } from "@/app/lib/server/derived-live-execution";

const DEFAULT_SETTINGS = { enabled: true, maxStake: 1_000_000, maxDailyRuns: 10_000, maxDailyLoss: 10_000_000, cooldownSeconds: 10 };
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);
const hashId = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 40);

const terminalOrderErrors = new Set([
  "LIVE_OPT_IN_REQUIRED", "KYC_REQUIRED", "ACCOUNT_RESTRICTED", "INSUFFICIENT_BALANCE",
  "DAILY_LOSS_LIMIT", "USER_RISK_LIMIT", "HOUSE_LIQUIDITY_LIMIT", "MODEL_VALIDATION_REQUIRED",
  "TREASURY_RECONCILIATION_MISMATCH", "LIVE_GATE_CLOSED", "AUTOMATION_CONFIGURATION_CHANGED",
  "INVALID_STAKE", "INVALID_CONTRACT", "INVALID_AUTOMATION_SIGNAL", "PAYOUT_LIMIT", "IDEMPOTENCY_CONFLICT",
]);

export async function processDueDerivedAutomationQueue(options: { limit?: number; now?: number } = {}) {
  const db = getAdminFirestore();
  const now = options.now ?? Date.now();
  const limit = Math.max(1, Math.min(30, options.limit ?? 20));
  const [pending, expired] = await Promise.all([
    db.collection("derivedLiveAutomationQueue").where("state", "==", "PENDING").where("nextAttemptAt", "<=", now).orderBy("nextAttemptAt", "asc").limit(limit).get(),
    db.collection("derivedLiveAutomationQueue").where("state", "==", "PROCESSING").where("leaseExpiresAt", "<=", now).orderBy("leaseExpiresAt", "asc").limit(limit).get(),
  ]);
  const candidates = new Map<string, any>();
  for (const doc of [...pending.docs, ...expired.docs]) candidates.set(doc.id, doc);
  let claimed = 0, executed = 0, retried = 0, blocked = 0, deadLettered = 0;

  for (const doc of [...candidates.values()].slice(0, limit)) {
    const taskRef = db.doc(doc.ref.path);
    const leaseToken = randomUUID();
    const claim: any = await db.runTransaction(async tx => {
      const snap = await tx.get(taskRef);
      if (!snap.exists) return null;
      const task = snap.data() || {};
      const due = Number(task.dueAt) <= now && Number(task.nextAttemptAt || task.dueAt) <= now;
      const expiredLease = task.state === "PROCESSING" && Number(task.leaseExpiresAt || 0) <= now;
      if (!(task.state === "PENDING" && due) && !expiredLease) return null;
      const attempts = Number(task.attempts || 0) + 1;
      tx.update(taskRef, { state: "PROCESSING", leaseToken, leaseExpiresAt: now + 90_000, attempts, updatedAt: now });
      return { ...task, attempts };
    });
    if (!claim) continue;
    claimed += 1;

    try {
      if (claim.signal !== "BUY" && claim.signal !== "SELL") throw new Error("INVALID_AUTOMATION_SIGNAL");
      const order = await createLiveDerivedContract({
        uid: String(claim.uid), symbol: String(claim.symbol), type: "RISE_FALL",
        side: claim.signal === "BUY" ? "RISE" : "FALL", digit: 0,
        stake: Number(claim.stake), duration: 5, unit: "ticks",
        idempotencyKey: String(claim.idempotencyKey),
        automationId: String(claim.automationId), strategyId: String(claim.strategyId),
        signal: claim.signal, signalPrice: Number(claim.signalPrice),
      });
      const runId = `run_live_${String(claim.automationId)}_${String(claim.tick)}`;
      await db.doc(`users/${claim.uid}/bots/${runId}`).set({
        recordType: "run", mode: "REAL", automationId: claim.automationId,
        automationName: claim.automationName || "Automation", strategyId: claim.strategyId,
        marketType: "derived", symbol: claim.symbol, signal: claim.signal,
        stake: claim.stake, status: "success", message: "Server-side live automation submitted a Derived practice-duration contract.",
        orderId: order.contract.id, price: claim.signalPrice, createdAt: now,
      }, { merge: true });
      await db.runTransaction(async tx => {
        const [taskSnap, automationSnap] = await Promise.all([
          tx.get(taskRef), tx.get(db.doc(`users/${claim.uid}/bots/${claim.automationId}`)),
        ]);
        if (!taskSnap.exists || taskSnap.data()?.leaseToken !== leaseToken) return;
        tx.update(taskRef, { state: "EXECUTED", contractId: order.contract.id, completedAt: Date.now(),
          leaseToken: null, leaseExpiresAt: null, updatedAt: Date.now() });
        if (automationSnap.exists) tx.update(automationSnap.ref, {
          lastLiveStatus: "success", lastLiveError: null, lastLiveContractId: order.contract.id,
          liveExecutionLockUntil: 0, updatedAt: Date.now(),
        });
      });
      executed += 1;
    } catch (error) {
      const message = String(error instanceof Error ? error.message : "AUTOMATION_EXECUTION_FAILED").slice(0, 180);
      // A missed worker heartbeat is an infrastructure outage, not a loss of
      // entitlement or a user-level policy violation. Keep the job retryable
      // and leave the automation enabled; live order creation still fails closed
      // until the durable worker is healthy again.
      const isTerminal = [...terminalOrderErrors].some(code => message.includes(code));
      const terminal = isTerminal || claim.attempts >= 12;
      const failedAt = Date.now();
      await db.runTransaction(async tx => {
        const [taskSnap, automationSnap] = await Promise.all([
          tx.get(taskRef), tx.get(db.doc(`users/${claim.uid}/bots/${claim.automationId}`)),
        ]);
        if (!taskSnap.exists || taskSnap.data()?.leaseToken !== leaseToken) return;
        tx.update(taskRef, {
          state: isTerminal ? "BLOCKED" : terminal ? "DEAD" : "PENDING",
          nextAttemptAt: failedAt + Math.min(60 * 60_000, 1000 * (2 ** Math.min(claim.attempts, 12))),
          leaseToken: null, leaseExpiresAt: null, lastError: message, lastFailedAt: failedAt, updatedAt: failedAt,
        });
        if (automationSnap.exists) tx.update(automationSnap.ref, {
          lastLiveStatus: isTerminal ? "blocked" : "failed", lastLiveError: message,
          liveExecutionLockUntil: 0, updatedAt: failedAt,
        });
      });
      if (isTerminal) blocked += 1;
      else if (claim.attempts >= 12) deadLettered += 1;
      else retried += 1;
    }
  }
  return { claimed, executed, retried, blocked, deadLettered };
}

export async function runDurableDerivedAutomationWorker(options: { limit?: number; now?: number } = {}) {
  const db = getAdminFirestore();
  const now = options.now ?? Date.now();
  const controlData = await ensureDerivedLiveReady(db);
  const controlRef = db.doc("systemControls/derivedLiveTrading");
  const gate = validateDerivedLiveApproval(controlData);
  if (!gate.allowed) return { enabled: false, reason: gate.reason };
  const secret = process.env.SYNTHETIC_ENGINE_SECRET || "varban_institutional_matching_engine_v4_secret_key";

  const limit = Math.max(1, Math.min(30, options.limit ?? 20));
  const workerStart = controlData?.worker || {};
  await controlRef.set({ worker: { ...workerStart, strategyStatus: "HEALTHY",
    lastStrategyHeartbeatAt: now, strategyDeadLetterCount: Number(workerStart.strategyDeadLetterCount || 0) } }, { merge: true });
  const automationSnapshot = await db.collectionGroup("bots")
    .where("recordType", "==", "automation")
    .where("enabled", "==", true)
    .limit(limit * 4).get();
  let evaluated = 0, enqueued = 0, skipped = 0, rejected = 0;

  for (const automationDoc of automationSnapshot.docs) {
    const uid = automationDoc.ref.parent.parent?.id;
    if (!uid) { skipped += 1; continue; }
    const config = automationDoc.data();
    if (config.executionMode === "DEMO") { skipped += 1; continue; }
    const symbol = String(config.symbol || "");
    const strategyId = String(config.strategyId || "");
    const market = DEFAULT_SYNTHETIC_CONFIGS[symbol];
    const template = AUTOMATION_TEMPLATES.find(item => item.id === config.templateId && item.strategyId === strategyId && item.markets.includes("derived"));
    if (config.marketType !== "derived" || !market?.active || !market.allowTrades || !template) { skipped += 1; continue; }

    const currentTick = Math.floor(now / market.tickMs);
    const series = getPriceRange(secret, market, currentTick - 99, 100).map(point => point.price);
    const signal = evaluateAutomation(strategyId, series);
    const signalPrice = series[series.length - 1];
    const jobId = hashId(`${uid}:${automationDoc.id}:${symbol}:${currentTick}:${signal || "NONE"}`);
    const jobRef = db.collection("derivedLiveAutomationQueue").doc(jobId);
    const automationRef = db.doc(`users/${uid}/bots/${automationDoc.id}`);
    const settingsRef = db.doc(`users/${uid}/bots/settings`);
    const userRef = db.doc(`users/${uid}`);
    const userRiskRef = db.doc(`derivedLiveUserRisk/${uid}`);

    const result = await db.runTransaction(async tx => {
      const [latestSnap, settingsSnap, userSnap, riskSnap, existingJob] = await Promise.all([
        tx.get(automationRef), tx.get(settingsRef), tx.get(userRef), tx.get(userRiskRef), tx.get(jobRef),
      ]);
      if (!latestSnap.exists || !userSnap.exists || existingJob.exists) return "SKIP";
      const latest = latestSnap.data() || {};
      const settings: Record<string, any> = { ...DEFAULT_SETTINGS, ...(settingsSnap.exists ? settingsSnap.data() : {}) };
      const account = userSnap.data() || {};
      if (!latest.enabled || latest.executionMode === "DEMO" ||
          latest.marketType !== "derived" || latest.symbol !== symbol || latest.strategyId !== strategyId ||
          Number(latest.lastLiveEvaluatedTick || 0) >= currentTick || Number(latest.liveExecutionLockUntil || 0) > now) return "SKIP";
      if (settings.enabled === false || account.status?.accountStatus === "Suspended" || account.status?.accountStatus === "Closed") {
        tx.update(automationRef, { lastLiveEvaluatedTick: currentTick, lastLiveStatus: "blocked",
          lastLiveError: "Account or global automation switch is disabled.", updatedAt: now });
        return "REJECT";
      }
      const day = utcDay(now);
      const intervalMs = latest.timeframe === "15m" ? 900_000 : latest.timeframe === "5m" ? 300_000 : 60_000;
      if (latest.lastLiveEvaluatedAt && now - Number(latest.lastLiveEvaluatedAt) < intervalMs) return "SKIP";
      if (!signal || latest.lastLiveSignal === signal) {
        tx.update(automationRef, { lastLiveEvaluatedTick: currentTick, lastLiveEvaluatedAt: now,
          lastLiveSignal: signal || null, lastLiveStatus: signal ? latest.lastLiveStatus || "idle" : "watching", updatedAt: now });
        return "SKIP";
      }
      const cooldown = Math.max(5, Number(latest.cooldownSeconds ?? settings.cooldownSeconds ?? 15));
      if (latest.lastLiveTriggeredAt && now - Number(latest.lastLiveTriggeredAt) < cooldown * 1000) {
        tx.update(automationRef, { lastLiveEvaluatedTick: currentTick, lastLiveEvaluatedAt: now });
        return "SKIP";
      }
      const dailyCount = latest.liveDailyRunDate === day ? Number(latest.liveDailyRunCount || 0) : 0;
      const globalCount = settings.liveDailyRunDate === day ? Number(settings.liveDailyRunCount || 0) : 0;
      const stake = Number(latest.stake || 0);
      if (!Number.isFinite(stake) || stake < market.minStake) {
        tx.update(automationRef, { lastLiveEvaluatedTick: currentTick, lastLiveEvaluatedAt: now,
          lastLiveStatus: "risk-limited", lastLiveError: "Stake is below the market minimum.", updatedAt: now });
        return "REJECT";
      }
      const idempotencyKey = `auto_${jobId}`;
      tx.create(jobRef, {
        uid, automationId: automationDoc.id, automationName: String(latest.name || "Automation"),
        strategyId, symbol, marketType: "derived", signal, signalPrice, stake,
        type: "RISE_FALL", side: signal === "BUY" ? "RISE" : "FALL", digit: 0,
        duration: 5, unit: "ticks", idempotencyKey,
        state: "PENDING", dueAt: now, nextAttemptAt: now, attempts: 0, createdAt: now, updatedAt: now,
      });
      tx.update(automationRef, { lastLiveEvaluatedTick: currentTick, lastLiveEvaluatedAt: now,
        lastLiveSignal: signal, lastLiveTriggeredAt: now, liveDailyRunDate: day,
        liveDailyRunCount: dailyCount + 1, liveExecutionLockUntil: now + 90_000,
        lastLiveStatus: "queued", lastLiveError: null, updatedAt: now });
      if (settingsSnap.exists) tx.update(settingsRef, { liveDailyRunDate: day, liveDailyRunCount: globalCount + 1 });
      else tx.set(settingsRef, { recordType: "settings", liveDailyRunDate: day, liveDailyRunCount: globalCount + 1 }, { merge: true });
      return "ENQUEUED";
    });
    evaluated += 1;
    if (result === "ENQUEUED") enqueued += 1;
    else if (result === "REJECT") rejected += 1;
    else skipped += 1;
  }

  const queueResult = await processDueDerivedAutomationQueue({ limit, now });
  const dead = await db.collection("derivedLiveAutomationQueue").where("state", "==", "DEAD").limit(1).get();
  const latestControl = await controlRef.get();
  const worker = latestControl.data()?.worker || {};
  await controlRef.set({ worker: {
    ...worker, strategyStatus: dead.empty ? "HEALTHY" : "DEGRADED",
    lastStrategyHeartbeatAt: Date.now(),
    strategyDeadLetterCount: dead.size,
    lastStrategyBatch: { evaluated, enqueued, skipped, rejected, ...queueResult },
  } }, { merge: true });
  return { enabled: true, evaluated, enqueued, skipped, rejected, ...queueResult };
}
