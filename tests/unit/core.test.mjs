import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function importTs(path, replacements = []) {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [from, to] of replacements) source = source.replaceAll(from, to);
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'));
}

const cleanModule = await importTs('../../src/app/lib/firestore-clean.ts');
const marketModule = await importTs('../../src/app/lib/market-service.ts');

test('Firestore cleaner preserves finite numeric position fields', () => {
  const result = cleanModule.cleanFirestoreData({
    stake: 25, entryPrice: 63250.5, timestamp: 1730000000000,
    leverage: 1, positionSize: 25, sl: 62000, tp: 65000,
    missing: undefined, invalid: Number.NaN, infinite: Number.POSITIVE_INFINITY,
    label: 'demo',
  });
  assert.deepEqual(result, {
    stake: 25, entryPrice: 63250.5, timestamp: 1730000000000,
    leverage: 1, positionSize: 25, sl: 62000, tp: 65000, label: 'demo',
  });
});

test('historical intervals accept shorthand and provider forms without double expansion', () => {
  const normalize = marketModule.normalizeHistoricalInterval;
  const cases = [
    ['1m', '1min'], ['5m', '5min'], ['15m', '15min'], ['30m', '30min'],
    ['1min', '1min'], ['5min', '5min'], ['15min', '15min'], ['1D', '1day'],
    ['1day', '1day'],
  ];
  for (const [input, expected] of cases) assert.equal(normalize(input), expected, input);
  assert.equal(normalize('bad-interval'), null);
});

test('market data URL uses normalized interval', async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    calls.push(String(url));
    return { ok: true, json: async () => ({ data: [] }) };
  };
  try {
    await marketModule.fetchHistoricalData('BTC/USD', '1min');
    await marketModule.fetchHistoricalData('BTC/USD', '5m');
    assert.match(calls[0], /interval=1min/);
    assert.match(calls[1], /interval=5min/);
    assert.doesNotMatch(calls[0], /1minin/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('chart timestamps preserve epoch seconds and normalize milliseconds and ISO dates', () => {
  assert.equal(marketModule.toChartTimestamp(1790000000), 1790000000);
  assert.equal(marketModule.toChartTimestamp(1790000000000), 1790000000);
  assert.equal(marketModule.toChartTimestamp('2026-11-04T10:00:00Z'), 1793786400);
});

test('quote timestamps normalize provider seconds, milliseconds and ISO dates', () => {
  const now = 1790000000000;
  assert.equal(marketModule.normalizeQuoteTimestamp(1790000000), now);
  assert.equal(marketModule.normalizeQuoteTimestamp(now), now);
  assert.equal(marketModule.normalizeQuoteTimestamp('2026-11-07T00:00:00Z'), Date.parse('2026-11-07T00:00:00Z'));
  assert.equal(marketModule.normalizeQuoteTimestamp(undefined), 0);
});

test('market quote freshness rejects closed, missing, stale and future-dated quotes', () => {
  const now = 1790000000000;
  assert.equal(marketModule.isFreshQuote({ status: 'Open', price: 10, timestamp: now - 5_000 }, 30_000, now), true);
  assert.equal(marketModule.isFreshQuote({ status: 'Open', price: 10, timestamp: now - 31_000 }, 30_000, now), false);
  assert.equal(marketModule.isFreshQuote({ status: 'Closed', price: 10, timestamp: now }, 30_000, now), false);
  assert.equal(marketModule.isFreshQuote({ status: 'Open', price: 0, timestamp: now }, 30_000, now), false);
  assert.equal(marketModule.isFreshQuote({ status: 'Open', price: 10, timestamp: now + 10_000 }, 30_000, now), false);
});
