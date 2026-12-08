import test from 'node:test';
import assert from 'node:assert/strict';
import * as house from '../../src/app/lib/server/trading/house-liquidity-pricing.ts';

const now = 1_800_000_000_000;
const tick = {
  provider: 'FINNHUB', symbol: 'BINANCE:BTCUSDT', price: 100_000,
  sourceTimestamp: now - 250, receivedAt: now - 100, sourceEventId: 'finnhub-event-001',
};
const spreadPolicy = { enabled: true, spreadBps: 20, minSpreadBps: 5, maxSpreadBps: 50, version: 3 };

test('builds Varban firm bid/ask from a fresh Finnhub reference and admin spread', () => {
  const q = house.buildHouseExecutableQuote({ tick, expectedSymbol: tick.symbol, spreadPolicy, quoteId: 'quote-000001', now });
  assert.equal(q.provider, 'VARBAN_HOUSE');
  assert.equal(q.referenceProvider, 'FINNHUB');
  assert.equal(q.referencePrice, 100_000);
  assert.ok(Math.abs(q.bid - 99_900) < 1e-8, `unexpected bid: ${q.bid}`);
  assert.ok(Math.abs(q.ask - 100_100) < 1e-8, `unexpected ask: ${q.ask}`);
  assert.equal(q.spreadBps, 20);
  assert.equal(q.spreadPolicyVersion, 3);
  assert.equal(q.referenceEventId, tick.sourceEventId);
});

test('rejects stale, future, wrong-symbol and malformed Finnhub ticks', () => {
  assert.equal(house.validateFinnhubReferenceTick({ ...tick, sourceTimestamp: now - 5_001 }, tick.symbol, now), 'REFERENCE_TICK_STALE');
  assert.equal(house.validateFinnhubReferenceTick({ ...tick, sourceTimestamp: now + 2_000 }, tick.symbol, now), 'REFERENCE_TICK_STALE');
  assert.equal(house.validateFinnhubReferenceTick({ ...tick, symbol: 'OTHER' }, tick.symbol, now), 'REFERENCE_TICK_INVALID');
  assert.equal(house.validateFinnhubReferenceTick({ ...tick, price: 0 }, tick.symbol, now), 'REFERENCE_TICK_INVALID');
  assert.equal(house.validateFinnhubReferenceTick(null, tick.symbol, now), 'REFERENCE_TICK_INVALID');
});

test('rejects disabled, malformed and out-of-policy admin spreads', () => {
  assert.equal(house.validateAdminSpreadPolicy({ ...spreadPolicy, enabled: false }), 'SPREAD_POLICY_DISABLED');
  assert.equal(house.validateAdminSpreadPolicy({ ...spreadPolicy, spreadBps: 0 }), 'SPREAD_POLICY_INVALID');
  assert.equal(house.validateAdminSpreadPolicy({ ...spreadPolicy, spreadBps: 51 }), 'SPREAD_POLICY_OUT_OF_BOUNDS');
  assert.equal(house.validateAdminSpreadPolicy({ ...spreadPolicy, maxSpreadBps: 501 }), 'SPREAD_POLICY_OUT_OF_BOUNDS');
  assert.throws(() => house.buildHouseExecutableQuote({ tick, expectedSymbol: tick.symbol, spreadPolicy, quoteId: 'x', now }), /QUOTE_ID_INVALID/);
});

const state = {
  verifiedCapitalUsd: 1_000_000, reconciledAt: now - 60_000,
  grossOpenExposureUsd: 100_000, reservedLiquidityUsd: 50_000,
  instrumentGrossExposureUsd: 25_000, instrumentReservedLiquidityUsd: 0,
};
const policy = { maxGrossExposurePct: 60, maxInstrumentExposurePct: 20, maxSingleOrderUsd: 100_000 };

test('house exposure stays within reconciled pool and configured limits', () => {
  const result = house.assessHouseCapacity({ state, policy, requestedNotionalUsd: 100_000, now });
  assert.deepEqual(result, {
    allowed: true, availableLiquidityUsd: 950_000,
    projectedGrossExposureUsd: 200_000, projectedInstrumentExposureUsd: 125_000,
  });
});

test('house capacity rejects stale treasury, over-ceiling capital and invalid risk state', () => {
  assert.equal(house.assessHouseCapacity({ state: { ...state, reconciledAt: now - 86_400_001 }, policy, requestedNotionalUsd: 1, now }).code, 'HOUSE_TREASURY_NOT_RECONCILED');
  assert.equal(house.assessHouseCapacity({ state: { ...state, verifiedCapitalUsd: 100_000_001 }, policy, requestedNotionalUsd: 1, now }).code, 'HOUSE_TREASURY_NOT_RECONCILED');
  assert.equal(house.assessHouseCapacity({ state: { ...state, grossOpenExposureUsd: -1 }, policy, requestedNotionalUsd: 1, now }).code, 'HOUSE_TREASURY_NOT_RECONCILED');
  assert.equal(house.assessHouseCapacity({ state: { ...state, instrumentReservedLiquidityUsd: -1 }, policy, requestedNotionalUsd: 1, now }).code, 'HOUSE_TREASURY_NOT_RECONCILED');
});

test('house capacity rejects single-order, gross and instrument concentration breaches', () => {
  assert.equal(house.assessHouseCapacity({ state, policy, requestedNotionalUsd: 100_001, now }).code, 'HOUSE_SINGLE_ORDER_LIMIT');
  assert.equal(house.assessHouseCapacity({ state, policy: { ...policy, maxGrossExposurePct: 19 }, requestedNotionalUsd: 100_000, now }).code, 'HOUSE_GROSS_EXPOSURE_LIMIT');
  assert.equal(house.assessHouseCapacity({ state, policy: { ...policy, maxInstrumentExposurePct: 10 }, requestedNotionalUsd: 80_000, now }).code, 'HOUSE_INSTRUMENT_EXPOSURE_LIMIT');
});

test('instrument concentration includes pending reservations', () => {
  assert.equal(house.assessHouseCapacity({
    state: { ...state, instrumentReservedLiquidityUsd: 100_001 },
    policy: { ...policy, maxInstrumentExposurePct: 10 },
    requestedNotionalUsd: 1,
    now,
  }).code, 'HOUSE_INSTRUMENT_LIQUIDITY_LIMIT');
});

test('does not treat declared $1m capacity as available liquidity when capital is not reconciled', () => {
  const unreconciled = { ...state, reconciledAt: 0 };
  assert.deepEqual(house.assessHouseCapacity({ state: unreconciled, policy, requestedNotionalUsd: 1, now }), {
    allowed: false, code: 'HOUSE_TREASURY_NOT_RECONCILED',
  });
});


test('gross notional and reserved payout liquidity are accounted separately', () => {
  const result = house.assessHouseCapacity({
    state, policy, requestedNotionalUsd: 100_000, requestedLiquidityUsd: 25_000, now,
  });
  assert.deepEqual(result, {
    allowed: true,
    availableLiquidityUsd: 950_000,
    projectedGrossExposureUsd: 200_000,
    projectedInstrumentExposureUsd: 125_000,
  });
});

test('house treasury requires fresh two-person evidence and a bounded risk policy', () => {
  const control = {
    stopWorker: { status: "HEALTHY", lastHeartbeatAt: now },
    treasury: {
      status: "RECONCILED", verifiedCapitalUsd: 1_000_000, reconciledAt: now - 60_000,
      reconciliationId: "BANK-RECON-0001", evidenceRef: "statement-2026-11",
      evidenceSha256: "a".repeat(64), reconciledBy: "admin-a", verifiedBy: "admin-b",
    },
    houseRiskPolicy: { maxGrossExposurePct: 60, maxInstrumentExposurePct: 20, maxSingleOrderUsd: 100_000 },
  };
  assert.deepEqual(house.houseTreasuryReadinessBlockers(control, now), []);
  assert.equal(house.houseTreasuryReadinessBlockers({
    ...control, treasury: { ...control.treasury, verifiedBy: "admin-a" },
  }, now).length, 1);
  assert.equal(house.houseTreasuryReadinessBlockers({
    ...control, houseRiskPolicy: { ...control.houseRiskPolicy, maxSingleOrderUsd: 2_000_000 },
  }, now).length, 1);
});


test('accepts a fresh Deriv reference tick without confusing it with an executable quote', () => {
  const derivTick = { ...tick, provider: 'DERIV', sourceEventId: 'deriv-R_100-1800000000-100000' };
  assert.equal(house.validateReferenceTick(derivTick, tick.symbol, now), null);
  const quote = house.buildHouseExecutableQuote({
    tick: derivTick, expectedSymbol: tick.symbol, spreadPolicy, quoteId: 'deriv-house-quote-0001', now,
  });
  assert.equal(quote.referenceProvider, 'DERIV');
  assert.equal(quote.provider, 'VARBAN_HOUSE');
});
