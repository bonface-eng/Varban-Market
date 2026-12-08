import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../src/app/lib/market-data-normalizers.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { parseAlphaFxSeries, parseAlphaWtiLatest } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('Alpha Vantage XAU FX history normalizes daily OHLC and sorts chronologically', () => {
  const payload = {
    'Time Series FX (Daily)': {
      '2026-11-03': { '1. open': '3990', '2. high': '4010', '3. low': '3980', '4. close': '4005' },
      '2026-11-02': { '1. open': '3970', '2. high': '4000', '3. low': '3960', '4. close': '3990' },
    },
  };
  const bars = parseAlphaFxSeries(payload);
  assert.equal(bars.length, 2);
  assert.ok(bars[0].time < bars[1].time);
  assert.deepEqual([bars[1].open, bars[1].high, bars[1].low, bars[1].close], [3990, 4010, 3980, 4005]);
});

test('Alpha Vantage WTI daily-value series normalizes a quote but does not fabricate OHLC bars', () => {
  const payload = { data: [{ date: '2026-11-03', value: '61.42' }, { date: '2026-11-02', value: '60.95' }] };
  assert.deepEqual(parseAlphaWtiLatest(payload), { date: '2026-11-03', price: 61.42 });
  assert.deepEqual(parseAlphaFxSeries(payload), []);
});

test('malformed or rate-limit payloads return no historical bars', () => {
  assert.deepEqual(parseAlphaFxSeries({ Note: 'API call frequency exceeded' }), []);
  assert.deepEqual(parseAlphaFxSeries({ 'Time Series FX (Daily)': { '2026-11-03': { '1. open': '0', '2. high': '1', '3. low': '2', '4. close': '3' } } }), []);
  assert.equal(parseAlphaWtiLatest({ data: [{ date: '2026-11-03', value: 'NaN' }] }), null);
});
