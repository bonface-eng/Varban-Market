import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("DEMO tick delivery wakes due contract settlement from the deterministic engine", async () => {
  const route = await read("../../src/app/api/synthetic/ticks/route.ts");
  assert.match(route, /settleDueDerivedContracts\(user\.uid, symbol, SECRET, currentTick, 30\)/);
});

test("REAL Deriv feed polling wakes the durable settlement worker without deciding outcomes in the browser", async () => {
  const route = await read("../../src/app/api/derived/live/ticks/route.ts");
  const hook = await read("../../src/app/lib/synthetic/use-synthetic-feed.ts");
  assert.match(route, /processDueLiveDerivedContracts\(\{ limit: 5 \}\)/);
  assert.match(hook, /api\/derived\/live\/ticks/);
  assert.match(hook, /wakeSettlementWorker/);
});

test("REAL tick contracts become worker-eligible immediately and settle only after actual Deriv tick count is available", async () => {
  const service = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(service, /dueAt: input\.unit === "ticks" \? now : expiryAt/);
  assert.match(service, /const finalIndex = entryIndex \+ duration/);
  assert.match(service, /if \(finalIndex >= prices\.length\) return null/);
  assert.doesNotMatch(service, /new Set\(times\)\.size !== times\.length/);
  assert.doesNotMatch(service, /new Set\(exitHistory\.times\.map\(Number\)\)/);
});

test("minute contracts settle from the first authoritative Deriv tick at or after expiry", async () => {
  const service = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(service, /const expiryAt = Number\(position\.expiryAt \|\| entryTime \+ durationMs\)/);
  assert.match(service, /findIndex\(time => Number\(time\) \* 1000 >= expiryAt\)/);
  assert.match(service, /dueAt: input\.unit === "ticks" \? now : expiryAt/);
});

test("DEMO early cashout is rejected after the contract final tick", async () => {
  const route = await read("../../src/app/api/derived/contracts/[contractId]/close/route.ts");
  assert.match(route, /currentTick >= finalTick/);
  assert.match(route, /CONTRACT_EXPIRED_USE_SETTLEMENT/);
});

test("REAL early cashout requires an unexpired contract and a fresh authoritative quote", async () => {
  const service = await read("../../src/app/lib/server/derived-live-execution.ts");
  const route = await read("../../src/app/api/derived/live/contracts/[contractId]/close/route.ts");
  assert.match(service, /getAuthoritativeDerivSettlement\(initial\)/);
  assert.match(service, /CONTRACT_EXPIRED_USE_SETTLEMENT/);
  assert.match(service, /DERIV_EARLY_EXIT_QUOTE_UNAVAILABLE/);
  assert.doesNotMatch(service, /Fall back to last known entry price/);
  assert.match(route, /DERIV_EARLY_EXIT_QUOTE_UNAVAILABLE/);
});
