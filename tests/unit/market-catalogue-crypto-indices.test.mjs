import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const instruments = await readFile(new URL("../../src/app/lib/instruments.ts", import.meta.url), "utf8");
const marketRoute = await readFile(new URL("../../src/app/api/market-data/route.ts", import.meta.url), "utf8");
const marketIcon = await readFile(new URL("../../src/components/MarketIcon.tsx", import.meta.url), "utf8");

test("volatility instruments are isolated from the Forex catalogue", () => {
  const forexSection = instruments.split("// FOREX")[1]?.split("// INDICES")[0] || "";
  assert.doesNotMatch(forexSection, /Volatility|1HZ\d+V|\bV(?:10|25|50|75|100)\b/);
  assert.match(instruments, /category: "Synthetic Indices"/);
});

test("crypto catalogue is expanded with reference-only status for new assets", () => {
  for (const symbol of ["XRP/USD", "BNB/USD", "ADA/USD", "DOGE/USD", "LTC/USD", "AVAX/USD", "LINK/USD", "DOT/USD", "TRX/USD", "BCH/USD", "XLM/USD", "UNI/USD", "ATOM/USD", "NEAR/USD", "SUI/USD", "TON/USD"]) {
    assert.ok(instruments.includes(`symbol: "${symbol}"`), `missing ${symbol}`);
  }
  assert.match(instruments, /marketType: "Digital Asset Reference"[\s\S]*?executionEnabled: false/);
});

test("crypto market data uses Binance primary and Kraken public fallback without credentials", () => {
  assert.match(marketRoute, /https:\/\/data-api\.binance\.vision/);
  assert.match(marketRoute, /https:\/\/api\.kraken\.com\/0\/public\/AssetPairs/);
  assert.match(marketRoute, /https:\/\/api\.kraken\.com\/0\/public\/Ticker/);
  assert.match(marketRoute, /fetchKrakenData\(symbol, type/);
  assert.match(marketRoute, /Binance Public/);
  assert.match(marketRoute, /Kraken Public/);
});

test("global indices have individual Varban-designed glyphs", () => {
  for (const symbol of ["US30", "NAS100", "US500", "UK100", "GER40", "FRA40", "EU50", "JP225", "HK50", "AUS200", "CHINA50", "INDIA50", "SG20"]) {
    assert.match(marketIcon, new RegExp(`\\b${symbol}: \\{ label:`));
  }
});
