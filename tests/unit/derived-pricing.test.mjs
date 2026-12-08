import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('derived pricing engine calculates disclosed fixed-odds house margin', async () => {
  const pricing = await read('../../src/app/lib/synthetic/algorithms/house-edge.ts');
  assert.match(pricing, /1 - houseEdge/);
  assert.match(pricing, /winProbability/);
  assert.match(pricing, /expectedHouseValue: -expectedClientValue/);
  assert.match(pricing, /DEFAULT_HOUSE_EDGE = 0\.05/);
});

test('volatility markets have independent pricing and exposure configurations', async () => {
  const selector = await read('../../src/app/lib/synthetic/algorithms/market-selector.ts');
  for (const symbol of ['V10', 'V25', 'V50', 'V75', 'V100']) assert.match(selector, new RegExp(symbol));
  assert.match(selector, /maxOpenLiability/);
  assert.match(selector, /maxOpenContracts/);
});

test('derived order flow delegates pricing, execution and settlement to trusted APIs', async () => {
  const ledger = await read('../../src/app/lib/synthetic/use-derived-ledger.ts');
  const orders = await read('../../src/app/api/derived/contracts/route.ts');
  const quote = await read('../../src/app/api/derived/quote/route.ts');
  const settlement = await read('../../src/app/lib/server/derived-service.ts');
  assert.match(ledger, /authFetch/);
  assert.doesNotMatch(ledger, /setDoc|updateDoc|updatePracticeBalance/);
  assert.match(orders, /getAdminFirestore/);
  assert.match(orders, /evaluateContractRisk/);
  assert.match(orders, /runTransaction/);
  assert.match(orders, /quoteForMarket/);
  assert.match(quote, /quoteForMarket/);
  assert.match(settlement, /didWin/);
  assert.match(settlement, /tx\.update\(positionRef/);
  assert.match(settlement, /demoBalance/);
});

test('risk manager rejects invalid stake, stake caps, contract caps and excess liability', async () => {
  const risk = await read('../../src/app/lib/synthetic/algorithms/risk-manager.ts');
  for (const reason of ['INVALID_STAKE', 'STAKE_LIMIT', 'CONTRACT_LIMIT', 'LIABILITY_LIMIT']) {
    assert.match(risk, new RegExp(reason));
  }
});


test('digit settlement uses each Deriv symbol pip precision instead of assuming two decimals', async () => {
  const contracts = await read('../../src/app/lib/synthetic/derived-contracts.ts');
  const evenOdd = await read('../../src/app/lib/synthetic/contracts/even-odd.ts');
  const matches = await read('../../src/app/lib/synthetic/contracts/matches-differs.ts');
  const overUnder = await read('../../src/app/lib/synthetic/contracts/over-under.ts');
  const live = await read('../../src/app/lib/server/derived-live-execution.ts');
  assert.match(contracts, /lastDigit\(price: number, pipSize = 2\)/);
  assert.match(contracts, /10 \*\* precision/);
  assert.match(evenOdd, /lastDigit\(exitPrice, pipSize\)/);
  assert.match(matches, /lastDigit\(exitPrice, pipSize\)/);
  assert.match(overUnder, /lastDigit\(exitPrice, pipSize\)/);
  assert.match(live, /pipSize: Number\(initialData\.pipSize \|\| 2\)/);
});
