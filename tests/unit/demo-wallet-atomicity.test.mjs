import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('standard demo order reserves stake and creates position in one Firestore transaction', async () => {
  const source = await read('../../src/app/lib/trades.ts');
  const place = source.slice(source.indexOf('export async function placeTrade'), source.indexOf('const closing ='));
  assert.match(place, /runTransaction\(db/);
  assert.match(place, /tx\.set\(positionRef, data\)/);
  assert.match(place, /tx\.update\(userRef, \{ demoBalance: nextBalance/);
  assert.match(place, /INSUFFICIENT|practice balance/i);
  assert.match(place, /const committedBalance = await runTransaction\(db/);
  assert.match(place, /if \(!pending\) setPracticeBalance\(committedBalance, uid\)/);
  assert.ok(place.indexOf("const committedBalance = await runTransaction") < place.indexOf("setPracticeBalance(committedBalance, uid)"));
});

test('standard demo settlement closes position and credits returned funds exactly once', async () => {
  const source = await read('../../src/app/lib/trades.ts');
  const close = source.slice(source.indexOf('export async function closeTrade'), source.indexOf('/** A timed trade that ended'));
  assert.match(close, /runTransaction\(db/);
  assert.match(close, /current\.status !== 'Open'/);
  assert.match(close, /tx\.update\(positionRef/);
  assert.match(close, /tx\.update\(userRef, \{ demoBalance: nextBalance/);
  assert.match(close, /payout\.returned/);
  assert.doesNotMatch(close, /updatePracticeBalance/);
});

test('Derived demo acceptance and settlement both use server transactions and a durable queue', async () => {
  const accept = await read('../../src/app/api/derived/contracts/route.ts');
  const settle = await read('../../src/app/lib/server/derived-service.ts');
  assert.match(accept, /db\.runTransaction/);
  assert.match(accept, /tx\.set\(userRef, \{ \.\.\.userData, demoBalance: nextBalance, demoBalanceUpdatedAt: now \}, \{ merge: true \}\)/);
  assert.match(accept, /derivedDemoSettlementQueue/);
  assert.match(settle, /db\.runTransaction/);
  assert.match(settle, /queueSnap\.data\(\)\?\.state !== "PENDING"/);
  assert.match(settle, /tx\.set\(userRef, \{ demoBalance: round2\(balance \+ grossPayout\)/);
  assert.match(settle, /p\.isDemo !== true/);
});
