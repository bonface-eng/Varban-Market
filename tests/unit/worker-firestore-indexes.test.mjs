import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const indexes = JSON.parse(readFileSync(new URL('../../firestore.indexes.json', import.meta.url), 'utf8')).indexes;
const hasIndex = (collectionGroup, queryScope, fields) => indexes.some(index =>
  index.collectionGroup === collectionGroup &&
  index.queryScope === queryScope &&
  JSON.stringify(index.fields) === JSON.stringify(fields.map(fieldPath => ({ fieldPath, order: 'ASCENDING' })))
);

test('Derived demo settlement workers query the bounded due queue', () => {
  assert.ok(hasIndex('derivedDemoSettlementQueue', 'COLLECTION', ['state', 'dueAt', '__name__']));
});

test('withdrawal dispatch scans pending payouts across user subcollections', () => {
  assert.ok(hasIndex('transactions', 'COLLECTION_GROUP', ['type', 'status', 'payoutState', 'timestamp']));
});

test('Derived live settlement worker can claim due and expired queue leases', () => {
  assert.ok(hasIndex('derivedLiveSettlementQueue', 'COLLECTION', ['state', 'nextAttemptAt', '__name__']));
  assert.ok(hasIndex('derivedLiveSettlementQueue', 'COLLECTION', ['state', 'leaseExpiresAt', '__name__']));
});

test('Derived automation worker can claim due and expired queue leases', () => {
  assert.ok(hasIndex('derivedLiveAutomationQueue', 'COLLECTION', ['state', 'nextAttemptAt', '__name__']));
  assert.ok(hasIndex('derivedLiveAutomationQueue', 'COLLECTION', ['state', 'leaseExpiresAt', '__name__']));
});

test('Derived automation discovery query has its collection-group index', () => {
  assert.ok(hasIndex('bots', 'COLLECTION_GROUP', ['recordType', 'enabled', 'executionMode', 'liveEnabled']));
});
