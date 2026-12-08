import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const helperSource = await readFile(new URL("../../src/app/lib/biquote-market-data.ts", import.meta.url), "utf8");
const helperJs = ts.transpileModule(helperSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const helper = await import("data:text/javascript;base64," + Buffer.from(helperJs).toString("base64"));

test("Biquote symbols and chart intervals are normalized for its public endpoints", () => {
  assert.equal(helper.toBiquoteSymbol("EUR/USD"), "EURUSD");
  assert.equal(helper.toBiquoteSymbol("BTC/USD"), "BTCUSD");
  assert.equal(helper.toBiquoteInterval("5min"), "5m");
  assert.equal(helper.toBiquoteInterval("60min"), "1h");
  assert.equal(helper.toBiquoteInterval("1week"), null);
});

test("Biquote quotes normalize last price, bid/ask midpoint and source timestamp", () => {
  const last = helper.normalizeBiquoteQuote({ bid: 1.0854, ask: 1.0856, last: 1.0855, time: "2026-11-21T10:30:00Z", volume: 12 });
  assert.equal(last.price, 1.0855);
  assert.equal(last.status, "Open");
  assert.equal(last.timestamp, Date.parse("2026-11-21T10:30:00Z"));

  const midpoint = helper.normalizeBiquoteQuote({ bid: 1.1, ask: 1.2, time: "2026-11-21T10:30:00Z" });
  assert.equal(midpoint.price, 1.15);
  const currentSchema = helper.normalizeBiquoteQuote({
    bid: 1.1, ask: 1.2, mid: 1.15, high: 1.3, low: 1.05,
    dayDiffPercent: -0.4, timestamp: "2026-11-21T10:31:00Z", marketState: "closed",
  });
  assert.equal(currentSchema.price, 1.15);
  assert.equal(currentSchema.changePercent, -0.4);
  assert.equal(currentSchema.status, "Closed");
  assert.equal(helper.normalizeBiquoteQuote({ bid: 1.1, ask: 1.2 }), null);
});

test("Biquote OHLC bars normalize timestamps, reject invalid candles and sort oldest first", () => {
  const bars = helper.normalizeBiquoteBars({ bars: [
    { openTime: "2026-11-21T10:05:00Z", open: 2, high: 3, low: 1, close: 2.5, tickVolume: 5 },
    { openTime: "2026-11-21T10:00:00Z", open: 1, high: 2, low: 0.5, close: 1.5, volume: 9 },
    { openTime: "bad-date", open: 1, high: 2, low: 0.5, close: 1.5 },
  ] });
  assert.equal(bars.length, 2);
  assert.ok(bars[0].time < bars[1].time);
  assert.equal(bars[0].volume, 9);
  assert.equal(bars[1].volume, 5);
});

test("display market route prioritizes Biquote and uses Binance public market data as crypto fallback", async () => {
  const route = await readFile(new URL("../../src/app/api/market-data/route.ts", import.meta.url), "utf8");
  assert.match(route, /fetchBiquoteData\(symbol/);
  assert.match(route, /fetchBinanceData\(symbol/);
  assert.match(route, /https:\/\/biquote\.io\/api\//);
  assert.match(route, /https:\/\/data-api\.binance\.vision/);
  assert.match(route, /provider: 'Unavailable'/);
  assert.doesNotMatch(route, /getMockPrice|Institutional Fallback Node/);
});

test("market service does not manufacture quote prices or historical candles when providers fail", async () => {
  const service = await readFile(new URL("../../src/app/lib/market-service.ts", import.meta.url), "utf8");
  assert.match(service, /status: 'Unavailable'/);
  assert.match(service, /return \[\];/);
  assert.doesNotMatch(service, /getClientMockPrice|Client Fallback Node/);
});


test("expanded forex catalogue includes major, minor and exotic pairs without enabling unapproved execution", async () => {
  const instruments = await readFile(new URL("../../src/app/lib/instruments.ts", import.meta.url), "utf8");
  assert.match(instruments, /symbol: "AUD\/USD"/);
  assert.match(instruments, /symbol: "EUR\/GBP"/);
  assert.match(instruments, /symbol: "USD\/ZAR"/);
  assert.match(instruments, /symbol: "USD\/INR"/);
  assert.match(instruments, /executionEnabled: false/);
  assert.match(instruments, /executionEnabled\?: boolean/);
  assert.equal((instruments.match(/category: "Forex"/g) || []).length, 79);
});

test("reference-only forex instruments are blocked by server-side quote and order paths", async () => {
  const orders = await readFile(new URL("../../src/app/lib/server/trading/live-orders.ts", import.meta.url), "utf8");
  const quotes = await readFile(new URL("../../src/app/lib/server/trading/standard-live-quotes.ts", import.meta.url), "utf8");
  assert.match(orders, /instrument\.executionEnabled === false/);
  assert.match(quotes, /item\.executionEnabled !== false/);
});

test("market registry distinguishes reference-only, closed and unavailable prices without excessive polling", async () => {
  const registry = await readFile(new URL("../../src/components/markets/MarketRegistry.tsx", import.meta.url), "utf8");
  assert.match(registry, /isReferenceOnly \? "Reference only"/);
  assert.match(registry, /status === "Unavailable" \? "Feed unavailable"/);
  assert.match(registry, /closedWithPrice/);
  assert.match(registry, /setInterval\(updatePrices, 60_000\)/);
});
