import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Derived automation bridge requires fresh feed, matching market and a Derived-approved strategy in both demo and live modes", async () => {
  const adapter = await read("../../src/app/lib/synthetic/algorithms/derived-automation-adapter.ts");
  assert.match(adapter, /!feedFresh/);
  assert.match(adapter, /automation\.marketType !== "derived"/);
  assert.match(adapter, /automation\.symbol !== activeSymbol/);
  assert.match(adapter, /template\.markets\.includes\("derived"\)/);
  assert.match(adapter, /signal === "BUY" \? "RISE" : "FALL"/);
  assert.match(adapter, /strategyId: automation\.strategyId/);
  assert.match(adapter, /signalPrice/);
});

test("Derived practice execution remains isolated while real execution uses Deriv services", async () => {
  const policy = await read("../../src/app/lib/synthetic/algorithms/derived-execution-policy.ts");
  const contracts = await read("../../src/app/api/derived/contracts/route.ts");
  const demoSettlement = await read("../../src/app/lib/server/derived-service.ts");
  const liveRoute = await read("../../src/app/api/derived/live/contracts/route.ts");
  const liveService = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(policy, /DERIVED_LIVE_EXECUTION_ENABLED = true/);
  assert.match(contracts, /rejectNonDemoDerivedExecution/);
  assert.match(contracts, /isDemo: true/);
  assert.match(contracts, /pricing: \{ mode: 'DEMO_PRACTICE' \}/);
  assert.match(demoSettlement, /demoBalance/);
  assert.match(liveRoute, /createLiveDerivedContract/);
  assert.match(liveService, /getVarbanDerivedProposal/);
  assert.match(liveService, /getDerivTickHistory/);
  assert.match(liveService, /provider: "DERIV"/);
});

test("Derived contract audit captures strategy provenance without trusting it for price or settlement", async () => {
  const ledger = await read("../../src/app/lib/synthetic/use-derived-ledger.ts");
  const route = await read("../../src/app/api/derived/contracts/route.ts");
  assert.match(ledger, /strategyId: p\.strategyId/);
  assert.match(ledger, /signalPrice: p\.signalPrice/);
  assert.match(route, /const strategyId = typeof body\.strategyId === "string"/);
  assert.match(route, /const signal = body\.signal === "BUY" \|\| body\.signal === "SELL"/);
  assert.match(route, /const signalPrice = Number\.isFinite\(signalPriceValue\) && signalPriceValue > 0/);
  assert.match(route, /strategyId, signal, signalPrice/);
  assert.match(route, /entryPrice = getPriceAtTick\(SECRET, market, currentTick\)/);
});

test("Derived terminal uses the dual-engine adapter and keeps the mobile manual ledger path", async () => {
  const page = await read("../../src/app/client/derived-terminal/page.tsx");
  assert.match(page, /buildDerivedAutomationOrder/);
  assert.match(page, /feedFresh: liveFeedFresh/);
  assert.match(page, /signalPrice: price/);
  assert.match(page, /ledger\.place\(built\.order\)/);
  assert.match(page, /onExecute=\{ledger\.place\}/);
});
