import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("Derived chart temporarily renders the previous built-in live chart while SmartCharts is unresolved", async () => {
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  const fallback = await read("src/components/terminal/SyntheticChartFallback.tsx");
  const layout = await read("src/app/layout.tsx");
  const packageJson = JSON.parse(await read("package.json"));
  const boundary = await read("src/components/terminal/SmartChartErrorBoundary.tsx");
  const loadError = await read("src/components/terminal/SmartChartLoadError.tsx");

  assert.ok(packageJson.dependencies["@deriv-com/smartcharts-champion"]);
  assert.match(chart, /import\("@deriv-com\/smartcharts-champion"\)/);
  assert.match(chart, /setSmartChartsPublicPath\("\/smartcharts\/"\)/);
  assert.match(chart, /library\.SmartChart/);
  assert.match(chart, /isAnimationEnabled=\{true\}/);
  assert.match(chart, /TEMPORARILY_USE_LEGACY_DERIVED_CHART = true/);
  assert.match(chart, /<SyntheticChartFallback/);
  assert.match(chart, /if \(TEMPORARILY_USE_LEGACY_DERIVED_CHART\) return/);
  assert.match(loadError, /Deriv SmartCharts could not load/);
  assert.match(chart, /catch \(error\)/);
  assert.match(chart, /typeof library\.setSmartChartsPublicPath !== "function"/);
  assert.match(chart, /typeof library\.SmartChart !== "function"/);
  assert.match(loadError, /Retry SmartCharts/);
  assert.match(loadError, /theme === "dark"/);
  assert.match(chart, /SmartChartErrorBoundary/);
  assert.match(boundary, /getDerivedStateFromError/);
  assert.match(chart, /setSmartChartView\(null\)/);
  assert.match(chart, /activeDesign\.surfaceClass/);
  assert.match(chart, /activeDesign\.chartType/);
  assert.match(chart, /\[loadAttempt\]/);
  assert.match(layout, /smartcharts\.css/);
  assert.match(fallback, /Built-in live line chart/);
});

test("Deriv history endpoint requires authentication and validates bounded query input", async () => {
  const route = await read("src/app/api/derived/chart-history/route.ts");
  assert.match(route, /await verifyUser\(req\)/);
  assert.match(route, /count < 1 \|\| count > 1000/);
  assert.match(route, /ALLOWED_GRANULARITIES/);
  assert.match(route, /Number\.isSafeInteger\(start\)/);
  assert.match(route, /Number\.isSafeInteger\(end\)/);
  assert.match(route, /status: 400/);
  assert.match(route, /instanceof AuthError/);
  assert.match(route, /status: error\.status/);
  assert.ok(route.includes('"Cache-Control": "no-store"'));
  assert.match(route, /getDerivTickHistory/);
  assert.match(route, /getDerivCandleHistory/);
  assert.doesNotMatch(route, /settle|cash.?out|placeOrder/i);
});

test("Deriv history service validates symbols, count, start and candle granularity", async () => {
  const api = await read("src/app/lib/server/deriv-public-api.ts");
  assert.match(api, /getDerivTickHistory/);
  assert.match(api, /getDerivCandleHistory/);
  assert.match(api, /\^\[A-Za-z0-9_\]\{2,30\}\$/);
  assert.match(api, /DERIV_TICK_COUNT_INVALID/);
  assert.match(api, /DERIV_TICK_START_INVALID/);
  assert.match(api, /DERIV_CANDLE_COUNT_INVALID/);
  assert.match(api, /DERIV_GRANULARITY_INVALID/);
  assert.match(api, /DERIV_CANDLE_START_INVALID/);
  assert.match(api, /style: "ticks"/);
  assert.match(api, /style: "candles"/);
  assert.match(api, /Number\.isFinite\(candle\.open\)/);
  assert.match(api, /Number\.isSafeInteger\(candle\.epoch\)/);
});

test("SmartCharts history requests are scoped to the active symbol and authenticated for Deriv", async () => {
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  assert.match(chart, /state\.activeInst\.symbol !== request\.symbol/);
  assert.match(chart, /state\.source !== "DERIV" \|\| !state\.user/);
  assert.match(chart, /state\.user\.getIdToken\(\)/);
  assert.match(chart, /Authorization: "Bearer " \+ token/);
  assert.match(chart, /cache: "no-store"/);
  assert.match(chart, /data\.source !== "DERIV"/);
  assert.match(chart, /data\.symbol !== request\.symbol/);
  assert.ok(chart.includes("granularity > 0") && chart.includes("candles: ticksToCandles"));
});

test("live quote subscriptions reject other symbols and unsubscribe only their own listener", async () => {
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  assert.match(chart, /request\.symbol !== state\.activeInst\.symbol/);
  assert.match(chart, /const key = request\.symbol \+ ":" \+ granularity/);
  assert.match(chart, /subscriptions\.current\.get\(key\) === subscriber/);
  assert.match(chart, /subscriptions\.current\.delete\(key\)/);
  assert.match(chart, /subscriptions\.current\.clear\(\)/);
  assert.match(chart, /\[activeInst\.symbol, source\]/);
});

test("live tick updates are ordered, deduplicated and emitted as tick or candle quotes", async () => {
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  assert.match(chart, /tick\.tick > subscriber\.lastTick/);
  assert.match(chart, /\.sort\(\(a, b\) => a\.tick - b\.tick\)/);
  assert.match(chart, /subscriber\.lastTick = tick\.tick/);
  assert.match(chart, /subscriber\.granularity === 0/);
  assert.match(chart, /tick: \{ epoch, quote: tick\.price, symbol: activeInst\.symbol \}/);
  assert.match(chart, /Math\.floor\(epoch \/ subscriber\.granularity\) \* subscriber\.granularity/);
  assert.match(chart, /subscriber\.bar\.high = Math\.max/);
  assert.match(chart, /subscriber\.bar\.low = Math\.min/);
  assert.match(chart, /subscriber\.bar\.close = tick\.price/);
  assert.match(chart, /ohlc:/);
});

test("synthetic tick history is converted into correctly bounded OHLC candles", async () => {
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  assert.match(chart, /function ticksToCandles/);
  assert.match(chart, /tick\.price <= 0/);
  assert.match(chart, /Math\.floor\(tick\.time \/ 1000 \/ granularity\) \* granularity/);
  assert.match(chart, /open: tick\.price, high: tick\.price, low: tick\.price, close: tick\.price/);
  assert.match(chart, /previous\.high = Math\.max/);
  assert.match(chart, /previous\.low = Math\.min/);
  assert.match(chart, /previous\.close = tick\.price/);
  assert.match(chart, /\.sort\(\(a, b\) => a\.epoch - b\.epoch\)/);
});

test("chart presentation does not replace the authoritative trading execution path", async () => {
  const desktop = await read("src/app/client/derived-terminal/page.tsx");
  const mobile = await read("src/components/terminal/MobileDerivedTerminal.tsx");
  const chart = await read("src/components/terminal/SyntheticChart.tsx");
  assert.match(desktop, /onExecute=\{ledger\.place\}/);
  assert.match(desktop, /source=\{accountMode === 'REAL' \? 'DERIV' : 'SYNTHETIC'\}/);
  assert.match(mobile, /onExecute/);
  assert.match(mobile, /source = 'SYNTHETIC'/);
  assert.match(chart, /getQuotes=\{getQuotes\}/);
  assert.match(chart, /subscribeQuotes=\{subscribeQuotes\}/);
  assert.match(chart, /barriers=\{barriers\}/);
  assert.doesNotMatch(chart, /placeOrder|settleContract|cashoutPosition/i);
});

test("SmartCharts postinstall fails the build if runtime chunks or chart assets are missing", async () => {
  const script = await read("scripts/copy-smartcharts-assets.mjs");
  assert.match(script, /smartcharts\.css/);
  assert.match(script, /chunkFiles\.length === 0/);
  assert.match(script, /chart runtime directory is missing/);
  assert.match(script, /dist\/assets and dist\/chart\/assets/);
  assert.match(script, /availableAssetDirs\.length === 0/);
  assert.match(script, /join\(packageDist, "assets"\)/);
  assert.match(script, /join\(chartDir, "assets"\)/);
  assert.match(script, /join\(publicRoot, "smartcharts"\)/);
  assert.match(script, /join\(publicRoot, "assets"\)/);
});
