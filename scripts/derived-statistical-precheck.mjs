import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ts = require("typescript");
const Module = require("node:module");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, isMain, options) {
  if (request.startsWith("@/")) request = path.resolve(root, "src", request.slice(2));
  return originalResolve.call(this, request, parent, isMain, options);
};
require.extensions[".ts"] = (mod, filename) => {
  const source = require("node:fs").readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    esModuleInterop: true, moduleResolution: ts.ModuleResolutionKind.NodeJs,
  }}).outputText;
  mod._compile(compiled, filename);
};

const { DEFAULT_SYNTHETIC_CONFIGS, getPriceRange } = require(path.join(root, "src/app/lib/synthetic/engine.ts"));
const { didWin, winChance } = require(path.join(root, "src/app/lib/synthetic/derived-contracts.ts"));
const samples = Math.max(1000, Math.min(250_000, Number(process.env.DERIVED_STATS_SAMPLES || 50_000)));
const secret = process.env.DERIVED_STATS_SEED || "varban-nonproduction-statistical-precheck-seed";
const durations = [1, 5, 10, 60];
const z = 1.96;

function interval(wins, total) {
  const p = wins / total;
  const denom = 1 + z * z / total;
  const center = (p + z * z / (2 * total)) / denom;
  const margin = z * Math.sqrt((p * (1 - p) / total) + (z * z / (4 * total * total))) / denom;
  return { low: center - margin, high: center + margin };
}
function summarize(wins, total, theoretical) {
  const observed = wins / total;
  const ci = interval(wins, total);
  return { wins, total, theoretical, observed: Number(observed.toFixed(6)),
    confidence95: { low: Number(ci.low.toFixed(6)), high: Number(ci.high.toFixed(6)) },
    absoluteDeviation: Number(Math.abs(observed - theoretical).toFixed(6)),
    calibratedWithinHalfPoint: Math.abs(observed - theoretical) <= 0.005 && ci.low <= theoretical && ci.high >= theoretical };
}
function sampleCase(prices, duration, type, side, digit, total) {
  let wins = 0;
  for (let i = 0; i < total; i++) {
    const entry = prices[i];
    const exit = prices[i + duration];
    const reset = type === "RESET_CALL_PUT" ? prices[i + Math.max(1, Math.round(duration / 2))] : null;
    if (didWin({ type, side, digit, entryPrice: entry, resetPrice: reset, exitPrice: exit })) wins++;
  }
  return summarize(wins, total, winChance(side, digit));
}

const report = {
  generatedAt: new Date().toISOString(),
  methodology: "Uses the exact repository synthetic price engine and settlement functions; consecutive tick samples, non-production seed, 95% Wilson intervals. This is a precheck, not independent certification.",
  samplesPerCase: samples,
  durationsTicks: durations,
  markets: [],
};
for (const market of Object.values(DEFAULT_SYNTHETIC_CONFIGS)) {
  const startTick = market.anchorTick + 100_000;
  const required = samples + Math.max(...durations) + 1;
  const prices = [];
  for (let offset = 0; offset < required; offset += 900) {
    const count = Math.min(900, required - offset);
    prices.push(...getPriceRange(secret, market, startTick + offset, count).map(point => point.price));
  }
  const durationReports = [];
  for (const duration of durations) {
    const cases = {
      rise: sampleCase(prices, duration, "RISE_FALL", "RISE", 0, samples),
      fall: sampleCase(prices, duration, "RISE_FALL", "FALL", 0, samples),
      even: sampleCase(prices, duration, "EVEN_ODD", "EVEN", 0, samples),
      odd: sampleCase(prices, duration, "EVEN_ODD", "ODD", 0, samples),
      resetCall: sampleCase(prices, duration, "RESET_CALL_PUT", "RESET_CALL", 0, samples),
      resetPut: sampleCase(prices, duration, "RESET_CALL_PUT", "RESET_PUT", 0, samples),
      matchesByDigit: [],
      differsByDigit: [],
      overByDigit: [],
      underByDigit: [],
    };
    for (let digit = 0; digit <= 9; digit++) {
      cases.matchesByDigit.push({ digit, ...sampleCase(prices, duration, "MATCHES_DIFFERS", "MATCHES", digit, samples) });
      cases.differsByDigit.push({ digit, ...sampleCase(prices, duration, "MATCHES_DIFFERS", "DIFFERS", digit, samples) });
      if (digit > 0) cases.underByDigit.push({ digit, ...sampleCase(prices, duration, "OVER_UNDER", "UNDER", digit, samples) });
      if (digit < 9) cases.overByDigit.push({ digit, ...sampleCase(prices, duration, "OVER_UNDER", "OVER", digit, samples) });
    }
    durationReports.push({ durationTicks: duration, cases });
  }
  report.markets.push({ symbol: market.symbol, volatility: market.volatility, tickMs: market.tickMs, durationReports });
}
const allCases = [];
for (const market of report.markets) for (const duration of market.durationReports) {
  const flatten = value => {
    if (value && typeof value === "object" && "absoluteDeviation" in value) allCases.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(flatten);
  };
  flatten(duration.cases);
}
report.summary = {
  caseCount: allCases.length,
  casesOutsideHalfPointCalibration: allCases.filter(item => !item.calibratedWithinHalfPoint).length,
  worstAbsoluteDeviation: Math.max(...allCases.map(item => item.absoluteDeviation)),
};
process.stdout.write(JSON.stringify(report, null, 2) + "\n");
