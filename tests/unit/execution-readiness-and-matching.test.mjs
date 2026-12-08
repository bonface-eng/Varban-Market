import test from "node:test";
import assert from "node:assert/strict";
import { evaluateExecutionReadiness } from "../../src/app/lib/server/trading/execution-readiness.ts";
import { planInternalMatches } from "../../src/app/lib/server/trading/internal-order-book.ts";

const readyConfig = {
  mode: "HYBRID",
  productionApproved: true,
  marketDataLicenseApproved: true,
  internalMatchingEnabled: true,
  internalOrderBookOperational: true,
  selfTradePreventionEnabled: true,
  priceTimePriorityEnabled: true,
  lpAdapters: [{ id: "provider-a", enabled: true, productionVerified: true }],
  riskEngineOperational: true,
  serverLedgerOperational: true,
  atomicSettlementOperational: true,
  idempotencyEnforced: true,
  reconciliationOperational: true,
  quoteValidationOperational: true,
  stopLossEngineOperational: true,
  killSwitchOperational: true,
  complianceApproved: true,
};

test("hybrid and house-liquidity readiness permit execution unless explicitly disabled or misconfigured", () => {
  assert.deepEqual(evaluateExecutionReadiness(readyConfig), {
    ready: true, mode: "HYBRID", blockers: [],
  });
  assert.deepEqual(evaluateExecutionReadiness(null), {
    ready: true, mode: "HOUSE_LIQUIDITY", blockers: [],
  });
  assert.deepEqual(evaluateExecutionReadiness(undefined), {
    ready: true, mode: "HOUSE_LIQUIDITY", blockers: [],
  });
  assert.equal(evaluateExecutionReadiness({ mode: "DISABLED" }).ready, false);
  assert.equal(evaluateExecutionReadiness({ ...readyConfig, productionApproved: false }).ready, false);
  assert.equal(evaluateExecutionReadiness({ ...readyConfig, marketDataLicenseApproved: false }).ready, false);
  assert.equal(evaluateExecutionReadiness({ mode: "HOUSE_LIQUIDITY", houseLiquidity: { enabled: false } }).ready, false);
});

test("HYBRID mode requires at least one enabled LP adapter with a valid id", () => {
  for (const lpAdapters of [
    [],
    [{ id: "", enabled: true, productionVerified: true }],
    [{ id: "disabled", enabled: false, productionVerified: true }],
  ]) {
    const result = evaluateExecutionReadiness({ ...readyConfig, lpAdapters });
    assert.equal(result.ready, false);
    assert.ok(result.blockers.some(x => x.includes("liquidity provider")));
  }
});

const order = (patch = {}) => ({
  id: "taker", ownerId: "buyer", accountId: "buyer-account", symbol: "EURUSD",
  side: "BUY", limitPrice: 1.1, remainingQuantity: 10, createdAt: 100,
  status: "OPEN", ...patch,
});

test("internal order matching respects price-time priority and partial quantities", () => {
  const result = planInternalMatches(order(), [
    order({ id: "p2", ownerId: "seller-2", accountId: "seller-2", side: "SELL", limitPrice: 1.09, remainingQuantity: 5, createdAt: 20 }),
    order({ id: "p1-late", ownerId: "seller-1", accountId: "seller-1", side: "SELL", limitPrice: 1.08, remainingQuantity: 3, createdAt: 20 }),
    order({ id: "p1-early", ownerId: "seller-3", accountId: "seller-3", side: "SELL", limitPrice: 1.08, remainingQuantity: 4, createdAt: 10 }),
  ]);
  assert.equal(result.status, "PLANNED");
  if (result.status !== "PLANNED") return;
  assert.deepEqual(result.allocations.map(x => x.makerOrderId), ["p1-early", "p1-late", "p2"]);
  assert.equal(result.allocations.reduce((n, x) => n + x.quantity, 0), 10);
  assert.equal(result.remainingQuantity, 0);
});

test("internal matching rejects self-trading before allocating any quantity", () => {
  const result = planInternalMatches(order(), [
    order({ id: "same-owner", ownerId: "buyer", accountId: "other-account", side: "SELL", limitPrice: 1.09 }),
    order({ id: "other", ownerId: "seller", accountId: "seller-account", side: "SELL", limitPrice: 1.1 }),
  ]);
  assert.deepEqual(result, {
    status: "REJECTED", reason: "SELF_TRADE_PREVENTED", allocations: [], remainingQuantity: 0,
  });
});

test("internal matching refuses shared accounts, malformed takers and never crosses unrelated books", () => {
  const self = planInternalMatches(order(), [
    order({ id: "same-account", ownerId: "another-user", accountId: "buyer-account", side: "SELL", limitPrice: 1.09 }),
  ]);
  assert.equal(self.status, "REJECTED");
  const malformed = planInternalMatches(order({ limitPrice: NaN }), []);
  assert.equal(malformed.status, "REJECTED");
  const noCross = planInternalMatches(order(), [
    order({ id: "not-crossing", ownerId: "seller", accountId: "seller", side: "SELL", limitPrice: 1.2 }),
    order({ id: "other-market", ownerId: "seller2", accountId: "seller2", side: "SELL", symbol: "GBPUSD", limitPrice: 1.09 }),
  ]);
  assert.deepEqual(noCross, { status: "PLANNED", allocations: [], remainingQuantity: 10 });
});
