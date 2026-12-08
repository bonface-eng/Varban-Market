import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('hybrid execution readiness keeps kill-switch and venue mode controls intact', async () => {
  const source = await read('../../src/app/lib/server/trading/execution-readiness.ts');
  assert.match(source, /export function evaluateExecutionReadiness/);
  assert.match(source, /c\.mode === 'DISABLED'/);
  assert.match(source, /c\.productionApproved === false/);
  assert.match(source, /c\.marketDataLicenseApproved === false/);
  assert.match(source, /c\.mode === 'HYBRID'/);
  assert.match(source, /resolvedMode === 'HOUSE_LIQUIDITY'/);
});

test('client trading and Firestore remain demo-only until trusted execution exists', async () => {
  const trades = await read('../../src/app/lib/trades.ts');
  const rules = await read('../../firestore.rules');
  assert.match(trades, /if \(mode === 'REAL'\) return \{ ok: false, error: 'REDIRECT_TO_LIVE' \}/);
  assert.match(rules, /request\.resource\.data\.isDemo == true/);
  assert.match(rules, /match \/positions\/{positionId}[\s\S]*?request\.resource\.data\.isDemo == true/);
  assert.match(rules, /match \/liveOrderIntents\/{intentId} \{ allow read, write: if false; \}/);
  assert.match(rules, /match \/liveLedger\/{entryId} \{ allow read, write: if false; \}/);
});

test('hybrid execution documentation forbids synthetic fills and client ledger writes', async () => {
  const doc = await read('../../docs/HYBRID_EXECUTION_SAFETY.md');
  assert.match(doc, /never fabricate a counterparty/i);
  assert.match(doc, /No client ledger writes/);
  assert.match(doc, /Partial fills remain partial/);
  assert.match(doc, /this change does not enable live trading/);
});

test('house-liquidity readiness supports HOUSE_LIQUIDITY disable switch', async () => {
  const source = await read('../../src/app/lib/server/trading/execution-readiness.ts');
  assert.match(source, /house\.enabled === false/);
  assert.match(source, /resolvedMode === 'HOUSE_LIQUIDITY'/);
});

test('live execution allows disabling commercial market-data rights explicitly', async () => {
  const source = await read('../../src/app/lib/server/trading/execution-readiness.ts');
  assert.match(source, /marketDataLicenseApproved === false/);
  assert.match(source, /Commercial market-data rights/);
});
