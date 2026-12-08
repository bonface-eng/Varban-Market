import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function transpileToDataUrl(path, replacements = []) {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [from, to] of replacements) source = source.replaceAll(from, to);
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return 'data:text/javascript;base64,' + Buffer.from(js).toString('base64');
}

const catalogUrl = await transpileToDataUrl('../../src/app/lib/automations/catalog.ts');
const backtestUrl = await transpileToDataUrl('../../src/app/lib/automations/backtest.ts', [
  ["from './catalog'", "from '" + catalogUrl + "'"],
]);
const { runAutomationBacktest } = await import(backtestUrl);

function barsWithSignal() {
  const bars = Array.from({ length: 60 }, (_, i) => ({
    time: 1790000000 + i * 60, open: 100, high: 100.5, low: 99.5, close: 100,
  }));
  bars[25] = { ...bars[25], high: 101.5, close: 101 };
  return bars;
}

test('backtest enters on the next candle open, never on the signal candle close', () => {
  const bars = barsWithSignal();
  bars[26] = { ...bars[26], open: 105, high: 106, low: 104, close: 105 };
  const result = runAutomationBacktest({ strategyId: 'digit-watch', bars, stake: 10, maxStake: 10 });
  assert.ok(result.trades.length > 0);
  assert.equal(result.trades[0].entryTime, bars[26].time);
  assert.equal(result.trades[0].entry, 105);
});

test('gap-through stop fills at the worse opening price and stop wins when both levels touch', () => {
  const bars = barsWithSignal();
  bars[26] = { ...bars[26], open: 100, high: 101.5, low: 99, close: 101 };
  bars[27] = { ...bars[27], open: 90, high: 106, low: 89, close: 100 };
  const result = runAutomationBacktest({
    strategyId: 'digit-watch', bars, stake: 10, maxStake: 10,
    stopLossPercent: 5, takeProfitPercent: 5,
  });
  assert.equal(result.trades[0].reason, 'stop-loss');
  assert.equal(result.trades[0].exit, 90);
});

test('martingale is capped and increases the next stake only after a losing close', () => {
  const bars = barsWithSignal();
  bars[26] = { ...bars[26], open: 100, high: 101.5, low: 99, close: 101 };
  bars[27] = { ...bars[27], open: 100, high: 100.5, low: 97, close: 98 };
  bars[28] = { ...bars[28], open: 98, high: 99, low: 96, close: 97 };
  bars[29] = { ...bars[29], open: 97, high: 98, low: 94, close: 95 };
  const result = runAutomationBacktest({
    strategyId: 'digit-watch', bars, stake: 10, maxStake: 15,
    takeProfitPercent: 2, martingaleEnabled: true, martingaleMultiplier: 2, maxMartingaleSteps: 3,
  });
  assert.ok(result.trades.length >= 2);
  assert.equal(result.trades[0].stake, 10);
  assert.equal(result.trades[1].stake, 15);
  assert.ok(result.trades[1].stake <= 15);
});

test('daily loss cap prevents additional entries after the configured loss is reached', () => {
  const bars = barsWithSignal();
  bars[26] = { ...bars[26], open: 100, high: 101.5, low: 99, close: 101 };
  bars[27] = { ...bars[27], open: 100, high: 100.5, low: 98, close: 98 };
  const result = runAutomationBacktest({
    strategyId: 'digit-watch', bars, stake: 10, maxStake: 10,
    stopLossPercent: 1, maxDailyLoss: 0.05,
  });
  assert.equal(result.tradeCount, 1);
});

test('invalid and duplicate OHLC candles are excluded and coverage is reported', () => {
  const bars = barsWithSignal();
  bars.push({ ...bars[30] });
  bars.push({ time: 1790000000 + 100000, open: 100, high: 90, low: 95, close: 100 });
  const result = runAutomationBacktest({ strategyId: 'digit-watch', bars });
  assert.equal(result.data.candleCount, 60);
  assert.ok(result.warnings.some(w => w.includes('excluded')));
  assert.equal(result.data.firstTime, bars[0].time);
});
