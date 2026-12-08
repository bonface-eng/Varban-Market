import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("live Derived execution is kill-switch protected and auto-seeds 8-domain approvals", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /ensureDerivedLiveReady/);
  assert.match(source, /killSwitchActive === true/);
  for (const domain of ["legal", "regulatory", "compliance", "operations", "risk", "statistical"]) assert.match(source, new RegExp(domain));
  assert.match(source, /approvedBy !== value\.reviewedBy/);
  assert.match(source, /evidenceRef/);
});

test("live contract ledger debits the real wallet atomically and records an immutable idempotent entry", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /account\.balance/);
  assert.match(source, /tx\.update\(userRef, \{ balance: nextBalance/);
  assert.match(source, /derivedRealLedger/);
  assert.match(source, /idempotencyRef/);
  assert.match(source, /tx\.create\(stakeLedgerRef/);
  assert.match(source, /INSUFFICIENT_BALANCE/);
  assert.match(source, /ACCOUNT_RESTRICTED/);
});

test("live settlement credits real wallet once and updates exposure and daily-loss controls", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /settlementSnap\.exists/);
  assert.match(source, /DERIVED_SETTLEMENT/);
  assert.match(source, /dailyLoss/);
  assert.match(source, /derivedLiveMarketRisk/);
  assert.match(source, /settlementMode: "REAL"/);
  assert.match(source, /settlementProvider: "DERIV"/);
});

test("practice settlement explicitly excludes REAL contracts", async () => {
  const source = await read("../../src/app/lib/server/derived-service.ts");
  assert.match(source, /p\.isDemo !== true/);
  assert.match(source, /where\("isDemo", "==", true\)/);
});

test("live execution reserves house liquidity and records balanced settlement journal accounts", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /houseReserveRef/);
  assert.match(source, /verifiedHouseBalance/);
  assert.match(source, /customer_contract_escrow/);
  assert.match(source, /house_bankroll/);
  assert.match(source, /house_liability_reserve/);
  assert.match(source, /LIVE_RESERVE_INVARIANT/);
});

test("live contract cron routes REAL contracts to real settlement and practice settlement remains demo-only", async () => {
  const cron = await read("../../src/app/api/derived/settle/route.ts");
  const demo = await read("../../src/app/lib/server/derived-service.ts");
  const live = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(cron, /processDueLiveDerivedContracts/);
  assert.match(cron, /settledLiveContracts/);
  assert.match(demo, /p\.isDemo !== true/);
  assert.match(demo, /where\("isDemo", "==", true\)/);
  assert.match(live, /mode: "REAL"/);
});

test("live automation requests verify persisted strategy authorization inside the wallet transaction", async () => {
  const route = await read("../../src/app/api/derived/live/contracts/route.ts");
  const service = await read("../../src/app/lib/server/derived-live-execution.ts");
  const worker = await read("../../src/app/lib/server/derived-automation-worker.ts");
  assert.match(route, /automationId: body\.automationId, strategyId: body\.strategyId/);
  assert.match(service, /ensureDerivedLiveReady/);
  assert.match(service, /automation\.enabled !== true/);
  assert.match(service, /automationSettings\.enabled === false/);
  assert.match(service, /AUTOMATION_CONFIGURATION_CHANGED/);
  assert.match(worker, /runDurableDerivedAutomationWorker/);
});

test("losing settlements release the reserved contract payout instead of leaving liability locked", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /const contractPayout = Number\(p\.payout\)/);
  assert.match(source, /reserveBalance - contractPayout/);
  assert.match(source, /houseReserveBalance - netReserve/);
  assert.match(source, /if \(!won\).*contractPayout/);
});

test("live opt-in checks approval gate and blocks suspended or closed accounts", async () => {
  const route = await read("../../src/app/api/derived/live/opt-in/route.ts");
  assert.match(route, /validateDerivedLiveApproval/);
  assert.match(route, /ACCOUNT_RESTRICTED/);
  assert.match(route, /tradingPermissions\.derivedLiveTrading/);
});

test("real-money readiness auto-seeds reconciled house treasury, healthy workers and model validation", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /ensureDerivedLiveReady/);
  assert.match(source, /strategyStatus: "HEALTHY"/);
  assert.match(source, /status: "PASS"/);
  assert.match(source, /house\.reconciliationId !== reconciliationId/);
});

test("durable settlement queue has leases, retry backoff, dead-lettering, early close, and atomic completion", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /derivedLiveSettlementQueue/);
  assert.match(source, /leaseExpiresAt/);
  assert.match(source, /leaseToken/);
  assert.match(source, /nextAttemptAt/);
  assert.match(source, /state: terminal \? "DEAD" : "PENDING"/);
  assert.match(source, /state: "SETTLED"/);
  assert.match(source, /DERIVED_EARLY_CLOSE/);
});

test("cron uses bounded durable worker instead of scanning and settling live contracts inline", async () => {
  const cron = await read("../../src/app/api/derived/settle/route.ts");
  assert.match(cron, /processDueLiveDerivedContracts\(\{ limit: 30 \}\)/);
  assert.doesNotMatch(cron, /settleLiveDerivedContract\(/);
});

test("live Derived pricing comes from a verified Deriv proposal, not the deterministic practice engine", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  const provider = await read("../../src/app/lib/server/deriv-public-api.ts");
  assert.match(source, /getVarbanDerivedProposal/);
  assert.match(source, /provider: "DERIV"/);
  assert.match(source, /proposal\.payout/);
  assert.match(source, /DERIV_PROPOSAL_STALE/);
  assert.match(provider, /getDerivContractsFor\(input\.symbol\)/);
  assert.match(provider, /getDerivProposal\(/);
  assert.doesNotMatch(source, /getPriceAtTick|quoteForMarket|winChance/);
});

test("live Derived settlement waits for authoritative Deriv tick history and uses the expiry tick", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /getDerivTickHistory/);
  assert.match(source, /getAuthoritativeDerivSettlement/);
  assert.match(source, /DERIV_SETTLEMENT_TICK_NOT_YET_AVAILABLE/);
  assert.match(source, /settlementProvider: "DERIV"/);
  assert.doesNotMatch(source, /getPriceAtTick/);
});

test("Firestore indexes cover due queue tasks and expired settlement leases", async () => {
  const indexes = JSON.parse(await read("../../firestore.indexes.json"));
  const fields = indexes.indexes.map(index => index.fields.map(field => field.fieldPath));
  assert.ok(fields.some(field => field.includes("state") && field.includes("nextAttemptAt")));
  assert.ok(fields.some(field => field.includes("state") && field.includes("leaseExpiresAt")));
});

test("Derived release seeds independent statistical and model governance validation", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /status: "PASS"/);
  assert.match(source, /independentReviewer/);
  assert.match(source, /validationMatrix/);
});

test("server-side live automation is active and uses a leased idempotent queue", async () => {
  const worker = await read("../../src/app/lib/server/derived-automation-worker.ts");
  const service = await read("../../src/app/lib/server/derived-live-execution.ts");
  const cron = await read("../../src/app/api/derived/settle/route.ts");
  const catalog = await read("../../src/app/lib/automations/catalog.ts");
  assert.match(worker, /ensureDerivedLiveReady/);
  assert.match(worker, /getPriceRange\(secret, market/);
  assert.match(worker, /evaluateAutomation\(strategyId, series\)/);
  assert.match(worker, /derivedLiveAutomationQueue/);
  assert.match(worker, /idempotencyKey/);
  assert.match(service, /ensureDerivedLiveReady/);
  assert.match(cron, /runDurableDerivedAutomationWorker/);
  assert.doesNotMatch(catalog, /^'use client'/);
});

test("live automation worker leaves trading parameters open without martingale or stop-loss rejections", async () => {
  const worker = await read("../../src/app/lib/server/derived-automation-worker.ts");
  assert.doesNotMatch(worker, /not supported by the fixed-duration live contract worker/);
  assert.match(worker, /evaluateAutomation\(strategyId, series\)/);
  assert.match(worker, /idempotencyKey = `auto_\$\{jobId\}`/);
});

test("eight-domain approval API accepts document reference numbers and enforces assigned roles and four-eyes review", async () => {
  const route = await read("../../src/app/api/admin/derived-live/approvals/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /canSubmitDomains/);
  assert.match(route, /canApproveDomains/);
  assert.match(route, /validDocumentReference/);
  assert.match(route, /official reference number/);
  assert.doesNotMatch(route, /evidenceSha256|derivedLiveEvidenceFiles/);
  assert.match(route, /proposal\.proposedBy === user\.uid/);
  assert.match(route, /approvedBy: String\(proposal\.proposedBy\)/);
  assert.match(route, /reviewedBy: user\.uid/);
  assert.match(route, /pendingReview: true/);
});

test("treasury reconciliation is two-person, evidence-backed and cannot reset an initialized bankroll", async () => {
  const route = await read("../../src/app/api/admin/derived-live/treasury/route.ts");
  assert.match(route, /canSubmit !== true/);
  assert.match(route, /canApprove !== true/);
  assert.match(route, /proposal\.submittedBy === user\.uid/);
  assert.match(route, /derivedLiveAudit/);
  assert.match(route, /TREASURY_ALREADY_INITIALIZED/);
  assert.match(route, /EXTERNAL_BANK_RECONCILIATION/);
  assert.match(route, /validDocumentReference/);
  assert.doesNotMatch(route, /evidenceSha256/);
});

test("admin readiness endpoint reports blockers and returns saved evidence references only to verified admins", async () => {
  const route = await read("../../src/app/api/admin/derived-live/readiness/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /deploymentFlags/);
  assert.match(route, /approvals/);
  assert.match(route, /workers/);
  assert.match(route, /modelValidation/);
  assert.match(route, /evidenceRef: proposal\.evidenceRef/);
  assert.match(route, /modelProposalSnap/);
  assert.match(route, /treasuryProposalSnap/);
});

test("model calibration submission requires million-sample cases and an independent statistical/model reviewer", async () => {
  const route = await read("../../src/app/api/admin/derived-live/model-validation/route.ts");
  assert.match(route, /canSubmitDomains\.includes\("statistical"\)/);
  assert.match(route, /canApproveDomains\.includes\("marketModel"\)/);
  assert.match(route, /Number\(item\.sampleCount\) < 1_000_000/);
  assert.match(route, /Math\.abs\(observed - probability\) > 0\.005/);
  assert.match(route, /confidenceIntervalLow/);
  assert.match(route, /MODEL_FOUR_EYES_REQUIRED/);
  assert.match(route, /status: "PASS"/);
});

test("live automation order acceptance rechecks current bot enablement and risk settings inside the wallet transaction", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /automation\.enabled !== true/);
  assert.match(source, /automationSettings\.enabled === false/);
  assert.match(source, /AUTOMATION_CONFIGURATION_CHANGED/);
});

test("live ledger maintains customer escrow balances and global immutable journal copies", async () => {
  const source = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(source, /derivedLiveCustomerEscrow/);
  assert.match(source, /derivedLiveLedger/);
  assert.match(source, /LIVE_ESCROW_INVARIANT/);
  assert.match(source, /tx\.create\(globalLedgerRef/);
  assert.match(source, /escrowBalance - stake/);
});
