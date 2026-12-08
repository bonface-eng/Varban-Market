import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = await readFile(new URL("../../src/app/lib/server/trading/internal-order-book.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { planInternalMatches } = await import("data:text/javascript;base64," + Buffer.from(javascript).toString("base64"));

const order = (overrides = {}) => ({
  id: "taker", ownerId: "client-a", accountId: "account-a", symbol: "EURUSD",
  side: "BUY", limitPrice: 1.1, remainingQuantity: 10, createdAt: 100,
  status: "OPEN", ...overrides,
});

test("internal matching applies best price then time priority", () => {
  const result = planInternalMatches(order(), [
    order({ id: "later", ownerId: "b", accountId: "b", side: "SELL", limitPrice: 1.09, createdAt: 30, remainingQuantity: 3 }),
    order({ id: "best", ownerId: "c", accountId: "c", side: "SELL", limitPrice: 1.08, createdAt: 20, remainingQuantity: 2 }),
    order({ id: "same-price-early", ownerId: "d", accountId: "d", side: "SELL", limitPrice: 1.08, createdAt: 10, remainingQuantity: 4 }),
  ]);
  assert.equal(result.status, "PLANNED");
  if (result.status !== "PLANNED") return;
  assert.deepEqual(result.allocations.map(x => x.makerOrderId), ["same-price-early", "best", "later"]);
  assert.deepEqual(result.allocations.map(x => x.price), [1.08, 1.08, 1.09]);
  assert.equal(result.remainingQuantity, 1);
});

test("self-trade prevention rejects the incoming order without producing allocations", () => {
  const result = planInternalMatches(order(), [
    order({ id: "own-resting", side: "SELL", limitPrice: 1.09, ownerId: "client-a", accountId: "account-z" }),
    order({ id: "external", side: "SELL", limitPrice: 1.1, ownerId: "client-b", accountId: "account-b" }),
  ]);
  assert.deepEqual(result, { status: "REJECTED", reason: "SELF_TRADE_PREVENTED", allocations: [], remainingQuantity: 0 });
});

test("self-trade prevention also blocks shared account ownership", () => {
  const result = planInternalMatches(order(), [
    order({ id: "same-account", side: "SELL", limitPrice: 1.09, ownerId: "different-user", accountId: "account-a" }),
  ]);
  assert.equal(result.status, "REJECTED");
});

test("non-crossing, cancelled and unrelated orders are not matched", () => {
  const result = planInternalMatches(order(), [
    order({ id: "too-expensive", side: "SELL", limitPrice: 1.11, ownerId: "b", accountId: "b" }),
    order({ id: "cancelled", side: "SELL", limitPrice: 1.09, ownerId: "c", accountId: "c", status: "CANCELLED" }),
    order({ id: "other-symbol", side: "SELL", symbol: "GBPUSD", limitPrice: 1.09, ownerId: "d", accountId: "d" }),
  ]);
  assert.deepEqual(result, { status: "PLANNED", allocations: [], remainingQuantity: 10 });
});

test("malformed incoming orders fail closed", () => {
  const result = planInternalMatches(order({ remainingQuantity: 0 }), []);
  assert.equal(result.status, "REJECTED");
  if (result.status === "REJECTED") assert.equal(result.reason, "INVALID_ORDER");
});
