import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("mobile Derived chart has no activity list; Orders owns open and settled contracts", async () => {
  const mobile = await read("src/components/terminal/MobileDerivedTerminal.tsx");
  const chartStart = mobile.indexOf("{activeView === 'CHART' && (");
  const ordersStart = mobile.indexOf("{activeView === 'ORDERS' && (");
  assert.ok(chartStart >= 0 && ordersStart > chartStart);
  const chartView = mobile.slice(chartStart, ordersStart);
  const ordersView = mobile.slice(ordersStart);
  assert.doesNotMatch(chartView, /Contract activity|tour-derived-mobile-activity/);
  assert.match(ordersView, /Contract activity · open and settled/);
  assert.match(ordersView, /rows\.positions\.map/);
  assert.match(ordersView, /rows\.history\.map/);
  assert.match(ordersView, /Cash out early/);
  assert.match(mobile, /tour-derived-mobile-orders/);
});

test("live tick contracts do not use a fabricated 500ms tick countdown", async () => {
  const ledger = await read("src/app/lib/synthetic/use-derived-ledger.ts");
  const contracts = await read("src/app/lib/synthetic/derived-contracts.ts");
  assert.match(contracts, /finalTick\?: number \| null/);
  assert.match(ledger, /finalTick: p\.finalTick \?\? null/);
  assert.match(ledger, /const isLiveTickContract = c\.mode === "REAL" && c\.unit === "ticks"/);
  assert.match(ledger, /const finalTick = isLiveTickContract \? null/);
  assert.match(ledger, /Settling on Deriv ticks/);
});

test("expired cash-out requests trigger the authoritative durable settlement worker", async () => {
  const execution = await read("src/app/lib/server/derived-live-execution.ts");
  assert.match(execution, /const wallClockExpired/);
  assert.match(execution, /const alreadyDue = await getAuthoritativeDerivSettlement\(initial\)/);
  assert.match(execution, /await processDueLiveDerivedContracts\(\{ limit: 30 \}\)/);
  assert.match(execution, /CONTRACT_EXPIRED_SETTLEMENT_PENDING/);
});

test("Deriv chart history adapter remains available while the previous chart is restored", async () => {
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  assert.match(chart, /return \{ candles: ticksToCandles\(sample, granularity\) \}/);
  assert.match(chart, /history: \{\s*prices:/);
  assert.match(chart, /return \{ candles: Array\.isArray\(data\.candles\)/);
  assert.match(chart, /<SyntheticChartFallback/);
  assert.match(chart, /TEMPORARILY_USE_LEGACY_DERIVED_CHART/);
});
