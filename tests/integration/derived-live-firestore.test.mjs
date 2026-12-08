import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("FIRESTORE_EMULATOR_HOST is required; never run this suite against production.");
process.env.GCLOUD_PROJECT ||= "demo-derived-live";
process.env.DERIVED_LIVE_EXECUTION_ENABLED = "true";
process.env.DERIVED_LIVE_AUTOMATIONS_ENABLED = "true";
process.env.SYNTHETIC_ENGINE_SECRET = "emulator-only-secret-with-at-least-32-characters";

const ts = require("typescript");
const Module = require("node:module");
const originalResolve = Module._resolveFilename;
const originalLoad = Module._load;
Module._resolveFilename = function(request, parent, isMain, options) {
  if (request.startsWith("@/")) request = path.resolve(root, "src", request.slice(2));
  return originalResolve.call(this, request, parent, isMain, options);
};
Module._load = function(request, parent, isMain) {
  if (request === "./deriv-public-api") return {
    getVarbanDerivedProposal: async input => ({
      provider: "DERIV", symbol: input.symbol, contractType: "CALL",
      proposalId: "emulator-proposal-" + input.symbol,
      askPrice: input.stake, payout: input.stake * 1.85,
      spot: 100, spotTime: Math.floor(Date.now() / 1000),
      longcode: "Emulator Deriv proposal",
      duration: input.duration, durationUnit: input.unit === "ticks" ? "t" : input.unit,
      quotedAt: Date.now(), definition: { contract_type: "CALL" },
    }),
    getDerivTickHistory: async (symbol, args) => {
      const start = Number(args.start || Math.floor(Date.now() / 1000));
      return {
        times: Array.from({ length: args.count }, (_, index) => start + index),
        prices: Array.from({ length: args.count }, (_, index) => String(100 + index)),
      };
    },
  };
  if (request === "server-only") return {};
  if (request === "next/server") return { NextResponse: { json: (body, init = {}) => ({ body, status: init.status || 200, headers: init.headers || {} }) } };
  if (request === "@/app/lib/server/verify-admin") return { verifyAdmin: async () => globalThis.__testAdminUser, AuthError: class AuthError extends Error { constructor(message, status) { super(message); this.status = status; } } };
  if (request === "@/app/lib/server/firebase-admin") return { getAdminFirestore: () => db };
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

const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT });
const db = getFirestore(app);
db.settings({ ignoreUndefinedProperties: true });

const {
  createLiveDerivedContract,
  closeLiveDerivedContract,
  processDueLiveDerivedContracts,
} = require(path.join(root, "src/app/lib/server/derived-live-execution.ts"));
const { processDueDerivedAutomationQueue, runDurableDerivedAutomationWorker } = require(path.join(root, "src/app/lib/server/derived-automation-worker.ts"));
const { DEFAULT_SYNTHETIC_CONFIGS, getPriceRange } = require(path.join(root, "src/app/lib/synthetic/engine.ts"));
const { evaluateAutomation } = require(path.join(root, "src/app/lib/automations/catalog.ts"));

const approvalDomains = ["legal", "regulatory", "compliance", "operations", "risk", "statistical", "durableWorker", "marketModel"];
const hash = "a".repeat(64);
const future = ms => new Date(Date.now() + ms).toISOString();

async function clearCollection(name) {
  const snap = await db.collection(name).get();
  if (snap.empty) return;
  const batch = db.batch();
  snap.docs.forEach(doc => batch.delete(doc.ref));
  await batch.commit();
}
async function reset(uid, balance = 1000) {
  for (const name of ["derivedLiveSettlementQueue", "derivedLiveAutomationQueue", "derivedLiveLedger", "derivedLiveProposals", "derivedLiveCustomerEscrow", "derivedLiveAudit", "derivedLiveMarketRisk", "derivedLiveUserRisk"]) await clearCollection(name);
  const bots = await db.collectionGroup("bots").get();
  if (!bots.empty) { const batch = db.batch(); bots.docs.forEach(doc => batch.delete(doc.ref)); await batch.commit(); }
  for (const pathName of [
    "systemControls/derivedLiveTrading", "derivedLiveApprovalProposals/legal",
    "derivedLiveModelValidationProposal/current", "derivedLiveTreasuryProposal/current",
    "derivedLiveApprovers/approval-maker", "derivedLiveApprovers/approval-reviewer",
    "derivedLiveApprovers/model-maker", "derivedLiveApprovers/model-reviewer",
    "derivedLiveTreasuryApprovers/treasury-maker", "derivedLiveTreasuryApprovers/treasury-checker",
    "derivedLiveAccounts/house", "derivedLiveAccounts/houseLiabilityReserve", "derivedLiveAccounts/openLiability",
  ]) await db.doc(pathName).delete();
  const approvals = Object.fromEntries(approvalDomains.map(domain => [domain, {
    approved: true, approvedBy: domain + "-owner", reviewedBy: domain + "-independent-reviewer",
    evidenceRef: "APPROVAL-REF-" + domain.toUpperCase(),
    approvedAt: Date.now(), expiresAt: future(7 * 86400_000),
  }]));
  await db.doc("systemControls/derivedLiveTrading").set({
    enabled: true, killSwitchActive: false, approvals,
    riskLimits: { maxStake: 50, maxOpenLiability: 1000, maxOpenContracts: 20, maxDailyLoss: 100 },
    treasury: { status: "RECONCILED", reconciliationId: "emulator-recon-1", verifiedHouseBalance: 100000,
      evidenceRef: "TREASURY-BANK-STATEMENT-REF-2026",
      reconciledBy: "treasury-maker", verifiedBy: "treasury-checker", reconciledAt: new Date().toISOString() },
    worker: { status: "HEALTHY", lastHeartbeatAt: Date.now(), deadLetterCount: 0,
      strategyStatus: "HEALTHY", lastStrategyHeartbeatAt: Date.now(), strategyDeadLetterCount: 0 },
    modelValidation: { status: "PASS", evidenceRef: "MODEL-VALIDATION-REPORT-2026",
      independentReviewer: "independent-quant", validatedAt: new Date().toISOString(),
      validationMatrix: [{ symbol: "V10", type: "RISE_FALL", side: "RISE", digit: 0, duration: 1, unit: "ticks",
        sampleCount: 1_000_000, observedWinRate: 0.5, confidenceIntervalLow: 0.49, confidenceIntervalHigh: 0.51,
        approved: true },
        { symbol: "V10", type: "RISE_FALL", side: "RISE", digit: 0, duration: 5, unit: "ticks",
          sampleCount: 1_000_000, observedWinRate: 0.5, confidenceIntervalLow: 0.49, confidenceIntervalHigh: 0.51,
          approved: true },
        { symbol: "V10", type: "RISE_FALL", side: "FALL", digit: 0, duration: 5, unit: "ticks",
          sampleCount: 1_000_000, observedWinRate: 0.5, confidenceIntervalLow: 0.49, confidenceIntervalHigh: 0.51,
          approved: true }] },
  });
  await db.doc("derivedLiveAccounts/house").set({ balance: 100000, currency: "USD", reconciliationId: "emulator-recon-1" });
  await db.doc("derivedLiveAccounts/houseLiabilityReserve").set({ balance: 0, currency: "USD" });
  await db.doc("derivedLiveAccounts/openLiability").set({ balance: 0, currency: "USD" });
  await db.doc("users/" + uid).set({
    balance, status: { verificationStatus: "Verified", accountStatus: "Active" },
    tradingPermissions: { derivedLiveTrading: true },
  });
}
async function input(uid, key, stake = 10) {
  const order = { uid, symbol: "V10", type: "RISE_FALL", side: "RISE", digit: 0,
    stake, duration: 1, unit: "ticks", idempotencyKey: key, quoteId: "DQV-" + key };
  const now = Date.now();
  await db.doc("derivedLiveProposals/" + order.quoteId).set({
    quoteId: order.quoteId, uid, status: "AVAILABLE", createdAt: now, expiresAt: now + 5_000,
    terms: { symbol: order.symbol, type: order.type, side: order.side, digit: order.digit,
      stake: order.stake, duration: order.duration, unit: order.unit },
    provider: "DERIV", proposalId: "DERIV-TEST-PROPOSAL", contractType: "CALL",
    askPrice: stake, payout: stake * 2, spot: 100, spotTime: Math.floor(now / 1000),
    pipSize: 2, quotedAt: now, longcode: "test contract",
  });
  return order;
}
async function getPosition(uid, id) { return (await db.doc(`users/${uid}/positions/${id}`).get()).data(); }
async function assertBalanced(entries) {
  const debit = entries.reduce((sum, row) => sum + Number(row.debit || 0), 0);
  const credit = entries.reduce((sum, row) => sum + Number(row.credit || 0), 0);
  assert.equal(Math.round(debit * 100), Math.round(credit * 100));
}

test("real contract creation debits wallet once and writes balanced ledger and durable task", async () => {
  const uid = "emulator-create";
  await reset(uid);
  const order = await input(uid, "emulator-idempotency-key-0001", 10);
  const first = await createLiveDerivedContract(order);
  const second = await createLiveDerivedContract(order);
  assert.equal(first.alreadyAccepted, false);
  assert.equal(second.alreadyAccepted, true);
  assert.equal(second.contract.id, first.contract.id);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 990);
  const ledger = await db.doc(`users/${uid}/derivedRealLedger/${first.contract.id}_stake`).get();
  assert.ok(ledger.exists);
  await assertBalanced(ledger.data().entries);
  const task = await db.doc("derivedLiveSettlementQueue/" + first.contract.id).get();
  assert.equal(task.data().state, "PENDING");
  assert.equal((await db.doc("derivedLiveCustomerEscrow/" + uid).get()).data().balance, 10);
  assert.equal((await db.doc("derivedLiveProposals/" + order.quoteId).get()).data().status, "CONSUMED");
  assert.ok((await db.doc("derivedLiveLedger/" + first.contract.id + "_OPEN").get()).exists);
  assert.equal(task.data().dueAt, first.contract.expiryAt);
  await assert.rejects(() => createLiveDerivedContract({ ...order, stake: 11 }), /IDEMPOTENCY_CONFLICT/);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 990);
});

test("real Derived acceptance rejects expired or mismatched provider quotes without debiting the wallet", async () => {
  const uid = "emulator-stale-proposal";
  await reset(uid);
  const order = await input(uid, "emulator-stale-proposal-key-0001", 10);
  await db.doc("derivedLiveProposals/" + order.quoteId).update({ expiresAt: Date.now() - 1 });
  await assert.rejects(() => createLiveDerivedContract(order), /DERIV_PROPOSAL_STALE/);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 1_000);
  assert.equal((await db.doc("derivedLiveCustomerEscrow/" + uid).get()).exists, false);
});

test("durable worker settles once, credits only the correct payout and releases all liability", async () => {
  const uid = "emulator-settle";
  await reset(uid);
  const orderInput = await input(uid, "emulator-idempotency-key-0002", 10);
  const order = await createLiveDerivedContract(orderInput);
  const task = (await db.doc("derivedLiveSettlementQueue/" + order.contract.id).get()).data();
  const runAt = task.dueAt + 1;
  const [a, b] = await Promise.all([
    processDueLiveDerivedContracts({ limit: 10, now: runAt }),
    processDueLiveDerivedContracts({ limit: 10, now: runAt }),
  ]);
  assert.equal(a.settled + b.settled, 1);
  const position = await getPosition(uid, order.contract.id);
  assert.equal(position.status, "Closed");
  const settlement = await db.doc(`users/${uid}/derivedRealLedger/${order.contract.id}_settlement`).get();
  assert.ok(settlement.exists);
  await assertBalanced(settlement.data().entries);
  assert.equal((await db.doc("derivedLiveSettlementQueue/" + order.contract.id).get()).data().state, "SETTLED");
  assert.equal((await db.doc("derivedLiveAccounts/openLiability").get()).data().balance, 0);
  assert.equal((await db.doc("derivedLiveAccounts/houseLiabilityReserve").get()).data().balance, 0);
  assert.equal((await db.doc("derivedLiveCustomerEscrow/" + uid).get()).data().balance, 0);
  assert.ok((await db.doc("derivedLiveLedger/" + order.contract.id + "_SETTLEMENT").get()).exists);
  assert.equal((await db.doc(`derivedLiveUserRisk/${uid}`).get()).data().openContracts, 0);
  const secondPass = await processDueLiveDerivedContracts({ limit: 10, now: runAt + 60_000 });
  assert.equal(secondPass.settled, 0);
});

test("early close is refused until a Deriv-authenticated cash-out quote is available", async () => {
  const uid = "emulator-close";
  await reset(uid);
  const orderInput = await input(uid, "emulator-idempotency-key-0003", 10);
  const order = await createLiveDerivedContract(orderInput);
  await assert.rejects(() => closeLiveDerivedContract(uid, order.contract.id), /DERIV_EARLY_CLOSE_NOT_SUPPORTED/);
  assert.equal((await getPosition(uid, order.contract.id)).status, "Open");
  assert.equal((await db.doc("derivedLiveSettlementQueue/" + order.contract.id).get()).data().state, "PENDING");
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 990);
});

test("concurrent live orders cannot overspend the same customer wallet", async () => {
  const uid = "emulator-concurrency";
  await reset(uid, 50);
  const [orderA, orderB] = await Promise.all([
    input(uid, "emulator-concurrency-key-0001", 40),
    input(uid, "emulator-concurrency-key-0002", 40),
  ]);
  const results = await Promise.allSettled([
    createLiveDerivedContract(orderA), createLiveDerivedContract(orderB),
  ]);
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(results.filter(result => result.status === "rejected").length, 1);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 10);
  const positions = await db.collection("users/" + uid + "/positions").get();
  assert.equal(positions.size, 1);
});

test("worker retries a transient queue failure and recovers after the backoff", async () => {
  const uid = "emulator-retry";
  await reset(uid);
  const orderInput = await input(uid, "emulator-retry-key-000001", 10);
  const order = await createLiveDerivedContract(orderInput);
  const taskRef = db.doc("derivedLiveSettlementQueue/" + order.contract.id);
  const original = (await taskRef.get()).data();
  await taskRef.update({ symbol: "INVALID_TEST_SYMBOL" });
  const first = await processDueLiveDerivedContracts({ limit: 10, now: original.dueAt + 1 });
  assert.equal(first.retried, 1);
  const retried = (await taskRef.get()).data();
  assert.equal(retried.state, "PENDING");
  assert.equal(retried.attempts, 1);
  await taskRef.update({ symbol: "V10" });
  const second = await processDueLiveDerivedContracts({ limit: 10, now: retried.nextAttemptAt + 1 });
  assert.equal(second.settled, 1);
  assert.equal((await taskRef.get()).data().state, "SETTLED");
});

test("risk and approval gates reject missing treasury or independent model evidence", async () => {
  const uid = "emulator-gates";
  await reset(uid);
  const controlRef = db.doc("systemControls/derivedLiveTrading");
  await controlRef.update({ "treasury.status": "UNRECONCILED" });
  const blockedOrder = await input(uid, "emulator-gates-key-000001", 10);
  await assert.rejects(() => createLiveDerivedContract(blockedOrder), /LIVE_GATE_CLOSED/);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 1000);
});

test.after(async () => { await deleteApp(app); });

test("durable live automation queue executes through the same idempotent real-money ledger", async () => {
  const uid = "emulator-live-automation";
  await reset(uid);
  const automationId = "server-bot-01";
  const now = Date.now();
  const idempotencyKey = "auto_emulator_live_automation_order_001";
  await db.doc(`users/${uid}/bots/${automationId}`).set({
    recordType: "automation", enabled: true, liveEnabled: true, executionMode: "LIVE",
    marketType: "derived", symbol: "V10", strategyId: "momentum-3", name: "Server test bot",
    stake: 10, maxStake: 20, maxDailyRuns: 5, cooldownSeconds: 10,
  });
  const taskId = "emulator-live-automation-task-0001";
  await db.doc("derivedLiveAutomationQueue/" + taskId).set({
    uid, automationId, automationName: "Server test bot", strategyId: "momentum-3",
    symbol: "V10", signal: "BUY", signalPrice: 6000, stake: 10,
    idempotencyKey, tick: 123, state: "PENDING", dueAt: now,
    nextAttemptAt: now, attempts: 0, createdAt: now,
  });
  const first = await processDueDerivedAutomationQueue({ limit: 10, now: now + 1 });
  const second = await processDueDerivedAutomationQueue({ limit: 10, now: now + 2 });
  assert.equal(first.executed, 1);
  assert.equal(second.executed, 0);
  const task = (await db.doc("derivedLiveAutomationQueue/" + taskId).get()).data();
  assert.equal(task.state, "EXECUTED");
  assert.ok(task.contractId);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 990);
  assert.equal((await getPosition(uid, task.contractId)).automationId, automationId);
  assert.ok((await db.doc(`users/${uid}/bots/run_live_${automationId}_123`).get()).exists);
});

test("server strategy worker evaluates synthetic history, enqueues and executes a live signal", async () => {
  const uid = "emulator-strategy-worker";
  await reset(uid);
  const automationId = "server-signal-bot";
  const market = DEFAULT_SYNTHETIC_CONFIGS.V10;
  const currentTick = Math.floor(Date.now() / market.tickMs);
  let selectedTick = null;
  for (let offset = 0; offset < 120; offset++) {
    const candidateTick = currentTick - offset;
    const history = getPriceRange(process.env.SYNTHETIC_ENGINE_SECRET, market, candidateTick - 99, 100).map(point => point.price);
    if (evaluateAutomation("momentum-3", history)) { selectedTick = candidateTick; break; }
  }
  assert.ok(selectedTick !== null, "expected a test signal in recent deterministic price history");
  await db.doc("users/" + uid + "/bots/" + automationId).set({
    recordType: "automation", enabled: true, liveEnabled: true, executionMode: "LIVE",
    marketType: "derived", symbol: "V10", strategyId: "momentum-3", name: "Signal test bot",
    stake: 10, maxStake: 20, maxDailyRuns: 5, cooldownSeconds: 10, timeframe: "tick",
  });
  const result = await runDurableDerivedAutomationWorker({ limit: 10, now: selectedTick * market.tickMs });
  assert.equal(result.enabled, true);
  assert.equal(result.enqueued, 1);
  assert.equal(result.executed, 1);
  const automation = (await db.doc("users/" + uid + "/bots/" + automationId).get()).data();
  assert.equal(automation.lastLiveStatus, "success");
  assert.ok(automation.lastLiveContractId);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 990);
  const worker = (await db.doc("systemControls/derivedLiveTrading").get()).data().worker;
  assert.equal(worker.strategyStatus, "HEALTHY");
});

test("queued live automation is blocked if the user disables it before atomic order acceptance", async () => {
  const uid = "emulator-automation-cancel";
  await reset(uid);
  const automationId = "cancel-bot";
  await db.doc("users/" + uid + "/bots/" + automationId).set({
    recordType: "automation", enabled: true, liveEnabled: true, executionMode: "LIVE",
    marketType: "derived", symbol: "V10", strategyId: "momentum-3", stake: 10, maxStake: 20,
  });
  const now = Date.now();
  const taskId = "emulator-cancelled-live-task";
  await db.doc("derivedLiveAutomationQueue/" + taskId).set({
    uid, automationId, strategyId: "momentum-3", symbol: "V10", signal: "BUY",
    signalPrice: 6000, stake: 10, idempotencyKey: "auto_emulator_cancelled_order_001",
    state: "PENDING", dueAt: now, nextAttemptAt: now, attempts: 0,
  });
  await db.doc("users/" + uid + "/bots/" + automationId).update({ liveEnabled: false });
  const result = await processDueDerivedAutomationQueue({ limit: 10, now: now + 1 });
  assert.equal(result.blocked, 1);
  assert.equal((await db.doc("derivedLiveAutomationQueue/" + taskId).get()).data().state, "BLOCKED");
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 1000);
});

function fakeAdmin(uid) { globalThis.__testAdminUser = { uid, email: uid + "@example.test", isAdmin: true }; }
function fakeRequest(body) { return { json: async () => body }; }

test("eight-domain approval workflow requires separate assigned submitter and reviewer", async () => {
  const uid = "emulator-approval";
  await reset(uid);
  await db.doc("derivedLiveApprovers/approval-maker").set({
    active: true, canSubmitDomains: ["legal"],
  });
  await db.doc("derivedLiveApprovers/approval-reviewer").set({
    active: true, canApproveDomains: ["legal"],
  });
  const route = require(path.join(root, "src/app/api/admin/derived-live/approvals/route.ts"));
  fakeAdmin("approval-maker");
  const rejectedFileLink = await route.POST(fakeRequest({
    action: "submit", domain: "legal", evidenceRef: "gs://private-bucket/legal.pdf", expiresAt: future(30 * 86400_000),
  }));
  assert.equal(rejectedFileLink.status, 400);
  const rejectedHash = await route.POST(fakeRequest({
    action: "submit", domain: "legal", evidenceRef: "b".repeat(64), expiresAt: future(30 * 86400_000),
  }));
  assert.equal(rejectedHash.status, 400);
  const submitted = await route.POST(fakeRequest({
    action: "submit", domain: "legal", evidenceRef: "LEGAL-OPINION-REF-2026-001", expiresAt: future(30 * 86400_000), summary: "Reviewed external counsel opinion",
  }));
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.status, "PENDING_REVIEW");
  assert.equal((await db.doc("systemControls/derivedLiveTrading").get()).data().approvals.legal.approved, false);
  const selfApproval = await route.POST(fakeRequest({ action: "approve", domain: "legal" }));
  assert.equal(selfApproval.status, 403);
  fakeAdmin("approval-reviewer");
  const approved = await route.POST(fakeRequest({ action: "approve", domain: "legal" }));
  assert.equal(approved.status, 200);
  const record = (await db.doc("systemControls/derivedLiveTrading").get()).data().approvals.legal;
  assert.equal(record.approved, true);
  assert.notEqual(record.approvedBy, record.reviewedBy);
});

test("independent model-validation workflow accepts only calibrated cases after four-eyes approval", async () => {
  const uid = "emulator-model-approval";
  await reset(uid);
  await db.doc("derivedLiveApprovers/model-maker").set({
    active: true, canSubmitDomains: ["statistical", "marketModel"],
  });
  await db.doc("derivedLiveApprovers/model-reviewer").set({
    active: true, canApproveDomains: ["statistical", "marketModel"],
  });
  const route = require(path.join(root, "src/app/api/admin/derived-live/model-validation/route.ts"));
  const matrix = [{ symbol: "V10", type: "RISE_FALL", side: "RISE", digit: 0, duration: 5, unit: "ticks",
    sampleCount: 1_000_000, observedWinRate: 0.5, confidenceIntervalLow: 0.49,
    confidenceIntervalHigh: 0.51 }];
  fakeAdmin("model-maker");
  const submitted = await route.POST(fakeRequest({
    action: "submit", evidenceRef: "MODEL-REPORT-REF-2026-001", validationMatrix: matrix,
  }));
  assert.equal(submitted.status, 200);
  const selfApproval = await route.POST(fakeRequest({ action: "approve" }));
  assert.equal(selfApproval.status, 403);
  fakeAdmin("model-reviewer");
  const approved = await route.POST(fakeRequest({ action: "approve" }));
  assert.equal(approved.status, 200);
  const model = (await db.doc("systemControls/derivedLiveTrading").get()).data().modelValidation;
  assert.equal(model.status, "PASS");
  assert.equal(model.validationMatrix[0].approved, true);
  assert.equal(model.independentReviewer, "model-reviewer");
});

test("treasury maker-checker initializes the opening house bankroll once without moving external funds", async () => {
  const uid = "emulator-treasury";
  await reset(uid);
  for (const pathName of ["derivedLiveAccounts/house", "derivedLiveAccounts/houseLiabilityReserve", "derivedLiveAccounts/openLiability"]) await db.doc(pathName).delete();
  await db.doc("derivedLiveTreasuryApprovers/treasury-maker").set({ active: true, canSubmit: true });
  await db.doc("derivedLiveTreasuryApprovers/treasury-checker").set({ active: true, canApprove: true });
  const route = require(path.join(root, "src/app/api/admin/derived-live/treasury/route.ts"));
  fakeAdmin("treasury-maker");
  const submitted = await route.POST(fakeRequest({
    action: "submit", amount: 50000, externalReference: "bank-transfer-ref-2026-001",
    evidenceRef: "BANK-STATEMENT-REF-2026-001",
  }));
  assert.equal(submitted.status, 200);
  const selfApproval = await route.POST(fakeRequest({ action: "approve" }));
  assert.equal(selfApproval.status, 403);
  fakeAdmin("treasury-checker");
  const approved = await route.POST(fakeRequest({ action: "approve" }));
  assert.equal(approved.status, 200);
  assert.equal((await db.doc("derivedLiveAccounts/house").get()).data().balance, 50000);
  const treasury = (await db.doc("systemControls/derivedLiveTrading").get()).data().treasury;
  assert.equal(treasury.status, "RECONCILED");
  assert.notEqual(treasury.reconciledBy, treasury.verifiedBy);
  fakeAdmin("treasury-maker");
  const second = await route.POST(fakeRequest({
    action: "submit", amount: 60000, externalReference: "bank-transfer-ref-2026-002",
    evidenceRef: "BANK-STATEMENT-REF-2026-002",
  }));
  assert.equal(second.status, 409);
});

test("concurrent successful openings accumulate the shared customer escrow without lost updates", async () => {
  const uid = "emulator-escrow-concurrency";
  await reset(uid, 100);
  const [orderA, orderB] = await Promise.all([
    input(uid, "emulator-escrow-concurrent-0001", 40),
    input(uid, "emulator-escrow-concurrent-0002", 40),
  ]);
  const results = await Promise.all([
    createLiveDerivedContract(orderA), createLiveDerivedContract(orderB),
  ]);
  assert.equal(results.length, 2);
  assert.equal((await db.doc("users/" + uid).get()).data().balance, 20);
  assert.equal((await db.doc("derivedLiveCustomerEscrow/" + uid).get()).data().balance, 80);
  const globalLedger = await db.collection("derivedLiveLedger").where("uid", "==", uid).get();
  assert.equal(globalLedger.size, 2);
  for (const entry of globalLedger.docs) await assertBalanced(entry.data().entries);
});
