import test, { after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const enabled = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
let app;
let db;
let live;
let Module;
let originalResolve;
let originalLoad;
let fillSequence = 0;
let stopQuoteMode = false;

const mockVenue = {
  id: "varban-house",
  capabilities: { atomicBracketOrders: true, fillOrKill: true },
  async getExecutableQuote(symbol) {
    if (!stopQuoteMode) return null;
    const quoteId = "HQ-STOP-" + Date.now();
    const quotedAt = Date.now();
    const quote = { quoteId, symbol, bid: 103, ask: 103.2, mid: 103.1, quotedAt,
      sourceTimestamp: quotedAt, expiresAt: quotedAt + 3_000, spreadBps: 20, policyVersion: 1, status: "AVAILABLE" };
    await db.doc("standardLiveQuotes/" + quoteId).set(quote);
    return quote;
  },
  async submitMarketOrder(request) {
    fillSequence += 1;
    return {
      status: "FILLED",
      fill: {
        venueId: "varban-house",
        venueOrderId: "HOUSE-OPEN-" + fillSequence,
        executionId: "HOUSE-FILL-" + fillSequence,
        symbol: request.symbol,
        side: request.side,
        fillPrice: 100.1,
        filledNotionalUsd: request.notionalUsd,
        quoteId: request.quoteId,
        filledAt: Date.now(),
        protectiveOrderId: "HOUSE-STOP-" + fillSequence,
      },
    };
  },
  async closePosition(request) {
    const quoteId = "HQ-CLOSE-" + Date.now();
    const quotedAt = Date.now();
    const marketPrice = stopQuoteMode ? 103 : 101;
    await db.doc("standardLiveQuotes/" + quoteId).set({
      quoteId, symbol: request.symbol, bid: marketPrice, ask: marketPrice + 0.2,
      quotedAt, sourceTimestamp: quotedAt, expiresAt: quotedAt + 3_000,
      spreadBps: 20, policyVersion: 1, status: "AVAILABLE",
    });
    const exitPrice = stopQuoteMode && request.positionSide === "BUY" && marketPrice >= Number(request.takeProfit)
      ? Number(request.takeProfit) : marketPrice;
    return {
      status: "CLOSED",
      venueId: "varban-house",
      venueOrderId: "HOUSE-CLOSE-" + request.clientOrderId,
      executionId: "HOUSE-CLOSE-FILL-" + request.clientOrderId,
      exitPrice,
      marketPrice,
      quoteId,
      executionPolicy: exitPrice !== marketPrice ? "TAKE_PROFIT_CAP" : "MARKET",
      filledAt: Date.now(),
    };
  },
};

if (enabled) {
  process.env.GCLOUD_PROJECT ||= "demo-standard-live";
  process.env.STANDARD_LIVE_EXECUTION_ENABLED = "true";
  const ts = require("typescript");
  Module = require("node:module");
  originalResolve = Module._resolveFilename;
  originalLoad = Module._load;
  Module._resolveFilename = function(request, parent, isMain, options) {
    if (request.startsWith("@/")) request = path.resolve(root, "src", request.slice(2));
    return originalResolve.call(this, request, parent, isMain, options);
  };
  Module._load = function(request, parent, isMain) {
    if (request === "server-only") return {};
    if (request === "@/app/lib/server/firebase-admin") return { getAdminFirestore: () => db };
    if (request === "./execution-venue") return {
      getExecutionVenue: () => mockVenue,
      getFinnhubReferenceTick: async () => null,
    };
    return originalLoad.call(this, request, parent, isMain);
  };
  require.extensions[".ts"] = (mod, filename) => {
    const source = require("node:fs").readFileSync(filename, "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      esModuleInterop: true, moduleResolution: ts.ModuleResolutionKind.NodeJs,
    }}).outputText;
    mod._compile(compiled, filename);
  };
  const { initializeApp } = require("firebase-admin/app");
  const { getFirestore } = require("firebase-admin/firestore");
  app = initializeApp({ projectId: process.env.GCLOUD_PROJECT }, "standard-live-integration");
  db = getFirestore(app);
  db.settings({ ignoreUndefinedProperties: true });
  live = require(path.join(root, "src/app/lib/server/trading/live-orders.ts"));
}

async function clearCollection(name) {
  const snapshot = await db.collection(name).get();
  if (snapshot.empty) return;
  const batch = db.batch();
  snapshot.docs.forEach(document => batch.delete(document.ref));
  await batch.commit();
}

async function reset(uid) {
  await db.recursiveDelete(db.doc("users/" + uid));
  for (const name of ["liveOrderIntents", "liveLedger", "liveExecutions", "liveStops", "liveExecutionAudit", "standardLiveQuotes"]) {
    await clearCollection(name);
  }
  await Promise.all([
    db.doc("liveUserRisk/" + uid).delete(),
    db.doc("liveCustomerEscrow/" + uid).delete(),
    db.doc("standardLiveHouseExposure/current").delete(),
    db.doc("standardLiveHouseExposure/instruments/bySymbol/BTC_USD").delete(),
    db.doc("systemControls/execution").delete(),
    db.doc("settings/platform").delete(),
    db.doc("standardLiveQuotes/HQ-INTEGRATION-001").delete(),
  ]);
  fillSequence = 0;
  stopQuoteMode = false;
  const now = Date.now();
  await db.doc("users/" + uid).set({
    balance: 1_000,
    status: { verificationStatus: "Verified", accountStatus: "Active" },
    tradingPermissions: { standardLiveTrading: true },
    standardLiveTradingConsent: {
      accepted: true, riskAcknowledged: true, disclosureVersion: "2026-11-18",
    },
  });
  await db.doc("systemControls/execution").set({
    enabled: true,
    killSwitchActive: false,
    requiredDisclosureVersion: "2026-11-18",
    readiness: {
      mode: "HOUSE_LIQUIDITY",
      productionApproved: true,
      marketDataLicenseApproved: true,
      riskEngineOperational: true,
      serverLedgerOperational: true,
      atomicSettlementOperational: true,
      idempotencyEnforced: true,
      reconciliationOperational: true,
      quoteValidationOperational: true,
      stopLossEngineOperational: true,
      killSwitchOperational: true,
      complianceApproved: true,
      houseLiquidity: {
        enabled: true, productionVerified: true, treasuryReconciled: true,
        referenceFeedOperational: true, spreadPolicyOperational: true, exposureControlsOperational: true,
      },
    },
    treasury: {
      status: "RECONCILED", verifiedCapitalUsd: 100_000,
      reconciliationId: "BANK-RECON-TEST-0001", evidenceRef: "emulator://bank-statement",
      evidenceSha256: "a".repeat(64), reconciledBy: "admin-requester", verifiedBy: "admin-approver",
      reconciledAt: now,
    },
    houseRiskPolicy: {
      maxGrossExposurePct: 50, maxInstrumentExposurePct: 20, maxSingleOrderUsd: 5_000,
    },
    stopWorker: { status: "HEALTHY", lastHeartbeatAt: now },
    riskLimits: { maxLeverage: 20, maxDailyLoss: 500, maxOpenPositions: 10, maxSlippagePct: 1 },
  });
  await db.doc("settings/platform").set({
    houseLiquidityEnabled: true, standardSpreadBps: 20,
    minHouseSpreadBps: 10, maxHouseSpreadBps: 50, spreadPolicyVersion: 1,
  });
  await db.doc("standardLiveQuotes/HQ-INTEGRATION-001").set({
    quoteId: "HQ-INTEGRATION-001", symbol: "BTC/USD", bid: 99.9, ask: 100.1,
    quotedAt: now, expiresAt: now + 3_000, status: "AVAILABLE",
  });
}

const uid = "standard-live-integration-user";
const order = {
  symbol: "BTC/USD", side: "BUY", stake: 100, leverage: 2,
  expectedPrice: 100.1, quoteId: "HQ-INTEGRATION-001", stopLoss: 99.5, takeProfit: 102,
};

test("Standard house order acceptance, Firestore fill, close, balances and immutable journals reconcile end to end", { skip: !enabled }, async () => {
  await reset(uid);
  const opened = await live.placeStandardLiveOrder({
    uid, idempotencyKey: "standard-live-integration-order-0001", order,
  });
  assert.equal(opened.ok, true);
  assert.equal(opened.position.status, "Open");
  assert.equal(opened.position.venueId, "varban-house");
  assert.equal(opened.position.entryPrice, 100.1);

  const replay = await live.placeStandardLiveOrder({
    uid, idempotencyKey: "standard-live-integration-order-0001", order,
  });
  assert.equal(replay.replay, true);
  assert.equal(replay.positionId, opened.position.id);

  assert.equal((await db.doc("users/" + uid).get()).data().balance, 900);
  assert.equal((await db.doc("liveCustomerEscrow/" + uid).get()).data().balance, 100);
  assert.equal((await db.doc("standardLiveQuotes/HQ-INTEGRATION-001").get()).data().status, "CONSUMED");
  assert.equal((await db.doc("liveStops/" + opened.position.protectiveOrderId).get()).data().status, "ACTIVE");
  assert.equal((await db.doc("liveLedger/" + opened.position.id + "_OPEN").get()).data().immutable, true);

  const closed = await live.closeStandardLivePosition({ uid, positionId: opened.position.id });
  assert.equal(closed.ok, true);
  assert.equal(closed.alreadyClosed, false);
  assert.ok(closed.pnl > 0);
  assert.ok((await db.doc("users/" + uid).get()).data().balance > 1_000);
  assert.equal((await db.doc("liveCustomerEscrow/" + uid).get()).data().balance, 0);
  assert.equal((await db.doc("liveStops/" + opened.position.protectiveOrderId).get()).data().status, "CLOSED");
  assert.equal((await db.doc("users/" + uid + "/positions/" + opened.position.id).get()).data().status, "Closed");

  const closeLedger = (await db.doc("liveLedger/" + opened.position.id + "_CLOSE").get()).data();
  assert.equal(closeLedger.immutable, true);
  const consumedQuotes = await db.collection("standardLiveQuotes").where("status", "==", "CONSUMED").get();
  assert.equal(consumedQuotes.size, 2);
  assert.equal(closeLedger.entries.reduce((sum, item) => sum + item.debit, 0),
    closeLedger.entries.reduce((sum, item) => sum + item.credit, 0));
  const houseExposure = (await db.doc("standardLiveHouseExposure/current").get()).data();
  assert.equal(houseExposure.grossOpenExposureUsd, 0);
  assert.equal(houseExposure.reservedLiquidityUsd, 0);
  const secondClose = await live.closeStandardLivePosition({ uid, positionId: opened.position.id });
  assert.equal(secondClose.alreadyClosed, true);
});

test("Standard stop worker executes a TP trigger from a fresh server quote and reconciles the house ledger", { skip: !enabled }, async () => {
  await reset(uid);
  const opened = await live.placeStandardLiveOrder({
    uid, idempotencyKey: "standard-live-stop-worker-order-0001", order,
  });
  stopQuoteMode = true;
  const result = await live.processStopOuts();
  assert.equal(result.liveClosed, 1);
  assert.equal(result.liveSkipped, 0);
  assert.equal(result.stopWorkerStatus, "HEALTHY");
  assert.equal((await db.doc("users/" + uid + "/positions/" + opened.position.id).get()).data().status, "Closed");
  assert.equal((await db.doc("systemControls/execution").get()).data().stopWorker.status, "HEALTHY");
  const position = (await db.doc("users/" + uid + "/positions/" + opened.position.id).get()).data();
  assert.equal(position.exitPrice, 102);
  assert.ok((await db.doc("users/" + uid).get()).data().balance > 1_000);
});

test("Standard house order refuses stale quotes and unreconciled treasury", { skip: !enabled }, async () => {
  await reset(uid);
  await db.doc("standardLiveQuotes/HQ-INTEGRATION-001").update({ expiresAt: Date.now() - 1 });
  await assert.rejects(() => live.placeStandardLiveOrder({
    uid, idempotencyKey: "standard-live-integration-order-0002", order,
  }), /QUOTE_STALE/);

  await db.doc("standardLiveQuotes/HQ-INTEGRATION-001").update({
    status: "AVAILABLE", quotedAt: Date.now(), expiresAt: Date.now() + 3_000,
  });
  await db.doc("systemControls/execution").update({ "treasury.status": "UNRECONCILED" });
  await assert.rejects(() => live.placeStandardLiveOrder({
    uid, idempotencyKey: "standard-live-integration-order-0003", order,
  }), /LIVE_UNAVAILABLE/);
});

if (enabled) {
  after(async () => {
    Module._load = originalLoad;
    Module._resolveFilename = originalResolve;
    const { deleteApp } = require("firebase-admin/app");
    await deleteApp(app);
  });
}
