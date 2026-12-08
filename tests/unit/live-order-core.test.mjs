import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../../src/app/lib/server/trading/live-order-core.ts';

const baseBody = { symbol: 'BTC/USD', side: 'BUY', stake: 100, leverage: 2, expectedPrice: 60000, quoteId: 'house-quote-0001', stopLoss: 58000 };
const limits = core.resolveLiveLimits({});
const instrument = { minStake: 50, maxStake: 50000, maxLeverage: 20 };
const risk = { openPositions: 0, openStake: 0, dailyLoss: 0 };
const parse = body => { const r = core.parsePlaceOrderBody(body); assert.equal(r.ok, true, JSON.stringify(r)); return r.value; };

test('SPOT (MARKET/LIMIT/STOP), DURATION, automated, and no-SL live orders are accepted', () => {
  assert.equal(core.parsePlaceOrderBody(baseBody).ok, true);
  assert.equal(core.parsePlaceOrderBody({ ...baseBody, quoteId: undefined }).ok, true);
  assert.equal(core.parsePlaceOrderBody({ ...baseBody, orderType: 'LIMIT', limitPrice: 59500 }).ok, true);
  assert.equal(core.parsePlaceOrderBody({ ...baseBody, orderType: 'STOP', limitPrice: 60500 }).ok, true);
  assert.equal(core.parsePlaceOrderBody({ ...baseBody, mode: 'DURATION', duration: '5m' }).ok, true);
  assert.equal(core.parsePlaceOrderBody({ ...baseBody, automationId: 'bot-1' }).ok, true);
  const { stopLoss, ...noStop } = baseBody;
  assert.equal(core.parsePlaceOrderBody(noStop).ok, true);
  assert.equal(core.parsePlaceOrderBody({ ...baseBody, stopLoss: null }).ok, true);
  assert.deepEqual(core.parsePlaceOrderBody({ ...baseBody, mode: 'INVALID' }), { ok: false, code: 'ORDER_TYPE_UNSUPPORTED' });
});

test('malformed or hostile order bodies are rejected, never coerced', () => {
  for (const bad of [null, undefined, 'x', 7, [], {}]) assert.equal(core.parsePlaceOrderBody(bad).ok, false);
  const cases = [
    { stake: -5 }, { stake: 0 }, { stake: NaN }, { stake: Infinity }, { stake: '100' }, { stake: 10.123 },
    { leverage: 0 }, { leverage: 1.5 }, { leverage: '5' }, { expectedPrice: 0 }, { expectedPrice: -1 }, { expectedPrice: 'abc' },
    { side: 'buy' }, { side: 'HOLD' }, { symbol: 'X' }, { symbol: 'A'.repeat(40) }, { symbol: 5 },
    { stopLoss: 0 }, { stopLoss: -3 }, { takeProfit: -1 }, { maxSlippagePct: 0 }, { maxSlippagePct: -1 },
  ];
  for (const patch of cases) assert.equal(core.parsePlaceOrderBody({ ...baseBody, ...patch }).ok, false, JSON.stringify(patch));
});

test('operator limits default to unlocked hard ceilings while normalizing invalid inputs', () => {
  assert.deepEqual(core.resolveLiveLimits(undefined), {
    maxStake: 1_000_000, maxOpenPositions: 1_000, maxDailyLoss: 1_000_000, maxLeverage: 100, maxSlippagePct: 10,
  });
  const elevated = core.resolveLiveLimits({ maxStake: 1e9, maxLeverage: 500, maxDailyLoss: 1e9, maxSlippagePct: 50, maxOpenPositions: 9999 });
  assert.equal(elevated.maxStake, 1_000_000); assert.equal(elevated.maxLeverage, 100); assert.equal(elevated.maxDailyLoss, 1_000_000);
  assert.equal(elevated.maxSlippagePct, 25); assert.equal(elevated.maxOpenPositions, 1_000);
  const junk = core.resolveLiveLimits({ maxStake: 'big', maxLeverage: -1, maxDailyLoss: NaN });
  assert.equal(junk.maxStake, 1_000_000); assert.equal(junk.maxLeverage, 100); assert.equal(junk.maxDailyLoss, 1_000_000);
});

test('Standard live execution allows trading unless master switch/kill switch/readiness/venue blocks', () => {
  const ready = { ready: true, blockers: [] };
  const control = { enabled: true, killSwitchActive: false };
  const valid = { envEnabled: true, control, readiness: ready, venueAvailable: true };
  assert.deepEqual(core.evaluateLiveGate(valid), { allowed: true, reason: null });
  assert.deepEqual(core.evaluateLiveGate({ ...valid, envEnabled: false }), { allowed: true, reason: null });
  assert.deepEqual(core.evaluateLiveGate({ ...valid, control: null }), { allowed: true, reason: null });
  const cases = [
    [{ ...valid, control: { enabled: false, killSwitchActive: false } }, 'STANDARD_LIVE_MASTER_SWITCH_DISABLED'],
    [{ ...valid, control: { enabled: true, killSwitchActive: true } }, 'STANDARD_LIVE_KILL_SWITCH_ACTIVE'],
    [{ ...valid, readiness: { ready: false, blockers: ['Treasury is not reconciled'] } }, 'Treasury is not reconciled'],
    [{ ...valid, venueAvailable: false }, 'STANDARD_LIVE_EXECUTION_VENUE_UNAVAILABLE'],
  ];
  for (const [input, reason] of cases) {
    const result = core.evaluateLiveGate(input);
    assert.equal(result.allowed, false);
    assert.equal(result.reason, reason);
  }
});

test('order checks enforce balance sufficiency, leverage ceiling, and stop/take-profit polarity', () => {
  const order = parse(baseBody);
  const check = (patch = {}, ctx = {}) => core.checkOrderAgainstLimits({ order: { ...order, ...patch }, limits, instrument, risk, balance: 1_000, ...ctx });
  assert.equal(check(), null);
  assert.equal(check({ stake: 500 }), null);
  assert.equal(check({ stake: 0.05 }), 'STAKE_LIMIT');
  assert.equal(check({ leverage: 101 }), 'LEVERAGE_LIMIT');
  assert.equal(check({}, { balance: 99.99 }), 'INSUFFICIENT_BALANCE');
  assert.equal(check({}, { balance: NaN }), 'INSUFFICIENT_BALANCE');
  assert.equal(check({ stopLoss: 61000 }), 'STOP_LOSS_INVALID');
  assert.equal(check({ takeProfit: 59000 }), 'TAKE_PROFIT_INVALID');
  assert.equal(check({ side: 'SELL', stopLoss: 58000 }), 'STOP_LOSS_INVALID');
  assert.equal(check({ side: 'SELL', stopLoss: 62000, takeProfit: 58000 }), null);
});

test('wide stop losses are left to trader discretion without rejecting valid polarity', () => {
  const order = parse({ ...baseBody, stake: 100, leverage: 5, expectedPrice: 100, stopLoss: 80 });
  const run = o => core.checkOrderAgainstLimits({ order: o, limits, instrument: { minStake: 1, maxStake: 5000, maxLeverage: 20 }, risk, balance: 1_000 });
  assert.equal(run(order), null);
  assert.equal(run({ ...order, side: 'SELL', stopLoss: 120 }), null);
});

test('slippage bounds, quote freshness and sanity', () => {
  assert.ok(Math.abs(core.slippageBounds(100, 'BUY', 0.5).worst - 100.5) < 1e-9);
  assert.ok(Math.abs(core.slippageBounds(100, 'SELL', 0.5).worst - 99.5) < 1e-9);
  assert.equal(core.withinBound(100.5, 'BUY', 100.5), true);
  assert.equal(core.withinBound(100.51, 'BUY', 100.5), false);
  assert.equal(core.withinBound(99.49, 'SELL', 99.5), false);
  const now = 1_000_000;
  const q = { symbol: 'BTC/USD', bid: 99, ask: 101, quoteId: 'q1', quotedAt: now - 500 };
  assert.equal(core.validateQuote(q, 'BTC/USD', now), null);
  assert.equal(core.validateQuote({ ...q, quotedAt: now - 10_000 }, 'BTC/USD', now), 'QUOTE_STALE');
  assert.equal(core.validateQuote({ ...q, quotedAt: now + 60_000 }, 'BTC/USD', now), 'QUOTE_STALE');
  assert.equal(core.validateQuote({ ...q, ask: 98 }, 'BTC/USD', now), 'QUOTE_UNAVAILABLE'); // crossed book
  assert.equal(core.validateQuote({ ...q, bid: 0 }, 'BTC/USD', now), 'QUOTE_UNAVAILABLE');
  assert.equal(core.validateQuote({ ...q, quoteId: '' }, 'BTC/USD', now), 'QUOTE_UNAVAILABLE');
  assert.equal(core.validateQuote(q, 'ETH/USD', now), 'QUOTE_UNAVAILABLE');
  assert.equal(core.validateQuote(null, 'BTC/USD', now), 'QUOTE_UNAVAILABLE');
  assert.equal(core.quoteSidePrice(q, 'BUY'), 101);
  assert.equal(core.quoteSidePrice(q, 'SELL'), 99);
});

test('a fill is accepted when complete, matching, inside slippage bounds, even without protective stop order', () => {
  const order = parse(baseBody);
  const fill = {
    venueId: 'lp-1', venueOrderId: 'o-1', executionId: 'e-1', symbol: 'BTC/USD', side: 'BUY',
    fillPrice: 60100, filledNotionalUsd: 200, filledAt: 1, protectiveOrderId: 'sl-1',
  };
  const args = { order, notionalUsd: 200, worst: 60300 };
  assert.equal(core.validateOpenFill({ fill, ...args }), null);
  assert.equal(core.validateOpenFill({ fill: null, ...args }), 'FILL_MALFORMED');
  assert.equal(core.validateOpenFill({ fill: { ...fill, executionId: '' }, ...args }), 'FILL_MALFORMED');
  assert.equal(core.validateOpenFill({ fill: { ...fill, symbol: 'ETH/USD' }, ...args }), 'FILL_MISMATCH');
  assert.equal(core.validateOpenFill({ fill: { ...fill, side: 'SELL' }, ...args }), 'FILL_MISMATCH');
  assert.equal(core.validateOpenFill({ fill: { ...fill, fillPrice: NaN }, ...args }), 'FILL_MALFORMED');
  assert.equal(core.validateOpenFill({ fill: { ...fill, filledNotionalUsd: 150 }, ...args }), 'FILL_PARTIAL');
  assert.equal(core.validateOpenFill({ fill: { ...fill, protectiveOrderId: undefined }, ...args }), null);
  assert.equal(core.validateOpenFill({ fill: { ...fill, fillPrice: 60301 }, ...args }), 'FILL_OUT_OF_BOUNDS');
  assert.equal(core.validateOpenFill({ fill: { ...fill, feeUsd: -1 }, ...args }), 'FILL_MALFORMED');
});

test('settlement maths: gains, losses capped at the stake, shorts, and invalid input', () => {
  const buy = { side: 'BUY', stake: 100, positionSize: 500, entryPrice: 100 };
  assert.deepEqual(core.computeSpotSettlement(buy, 110), { returned: 150, pnl: 50 });
  assert.deepEqual(core.computeSpotSettlement(buy, 95), { returned: 75, pnl: -25 });
  assert.deepEqual(core.computeSpotSettlement(buy, 70), { returned: 0, pnl: -100 }); // loss never exceeds the stake
  const sell = { ...buy, side: 'SELL' };
  assert.deepEqual(core.computeSpotSettlement(sell, 90), { returned: 150, pnl: 50 });
  assert.deepEqual(core.computeSpotSettlement(sell, 130), { returned: 0, pnl: -100 });
  assert.deepEqual(core.computeSpotSettlement(buy, 100), { returned: 100, pnl: 0 });
  for (const bad of [0, -5, NaN, Infinity]) assert.throws(() => core.computeSpotSettlement(buy, bad), /LIVE_SETTLEMENT_INVALID/);
  assert.throws(() => core.computeSpotSettlement({ ...buy, entryPrice: 0 }, 100), /LIVE_SETTLEMENT_INVALID/);
  // Cents are rounded, not accumulated as float noise.
  const odd = core.computeSpotSettlement({ side: 'BUY', stake: 33.33, positionSize: 99.99, entryPrice: 3 }, 3.1);
  assert.equal(odd.returned, Math.round(odd.returned * 100) / 100);
});

test('every journal balances to the cent, including awkward amounts', () => {
  const sum = entries => entries.reduce((a, e) => ({ d: a.d + e.debit, c: a.c + e.credit }), { d: 0, c: 0 });
  const balanced = entries => { const s = sum(entries); assert.equal(Math.round(s.d * 100), Math.round(s.c * 100)); };
  balanced(core.reserveEntries(123.45));
  balanced(core.releaseEntries(123.45));
  for (const [stake, returned] of [[100, 150], [100, 75.5], [100, 0], [100, 100], [0.01, 0.02], [999.99, 1500.01], [33.33, 0]]) {
    balanced(core.closeEntries(stake, returned));
  }
  // A gain books a debit to clearing, a loss books a credit.
  assert.deepEqual(core.closeEntries(100, 150).find(e => e.account === 'venue_settlement_clearing'), { account: 'venue_settlement_clearing', debit: 50, credit: 0 });
  assert.deepEqual(core.closeEntries(100, 40).find(e => e.account === 'venue_settlement_clearing'), { account: 'venue_settlement_clearing', debit: 0, credit: 60 });
  assert.equal(core.closeEntries(100, 100).some(e => e.account === 'venue_settlement_clearing'), false);
});

test('unbalanced or invalid journals are refused', () => {
  assert.throws(() => core.assertBalanced([{ account: 'a', debit: 10, credit: 0 }, { account: 'b', debit: 0, credit: 9.99 }]), /LIVE_LEDGER_UNBALANCED/);
  assert.throws(() => core.assertBalanced([{ account: 'a', debit: -1, credit: 0 }, { account: 'b', debit: 0, credit: -1 }]), /LIVE_LEDGER_INVALID/);
  assert.throws(() => core.assertBalanced([{ account: 'a', debit: NaN, credit: 0 }]), /LIVE_LEDGER_INVALID/);
  assert.throws(() => core.assertBalanced([]), /LIVE_LEDGER_UNBALANCED/);
});

test('every error code the service can raise maps to an HTTP status', () => {
  for (const code of ['LIVE_UNAVAILABLE', 'KYC_REQUIRED', 'INSUFFICIENT_BALANCE', 'STOP_LOSS_REQUIRED', 'ORDER_UNRESOLVED', 'POSITION_NOT_FOUND']) {
    assert.ok(Number.isInteger(core.LIVE_ERROR_STATUS[code]), code);
  }
  assert.equal(core.LIVE_ERROR_STATUS.ORDER_UNRESOLVED, 202);
});


test('corrupt or missing risk counters fail closed instead of defaulting to zero', () => {
  const order = parse(baseBody);
  const run = patch => core.checkOrderAgainstLimits({
    order, limits, instrument, risk: { ...risk, ...patch }, balance: 1_000,
  });
  assert.equal(run({ openPositions: NaN }), 'RISK_STATE_INVALID');
  assert.equal(run({ openPositions: -1 }), 'RISK_STATE_INVALID');
  assert.equal(run({ openStake: Infinity }), 'RISK_STATE_INVALID');
  assert.equal(run({ openStake: -0.01 }), 'RISK_STATE_INVALID');
  assert.equal(run({ dailyLoss: NaN }), 'RISK_STATE_INVALID');
  assert.equal(run({ dailyLoss: -1 }), 'RISK_STATE_INVALID');
  assert.equal(core.checkOrderAgainstLimits({ order, limits, instrument: { ...instrument, maxStake: NaN }, risk, balance: 1_000 }), 'INSTRUMENT_LIMITS_INVALID');
  assert.equal(core.checkOrderAgainstLimits({ order, limits: { ...limits, maxDailyLoss: NaN }, instrument, risk, balance: 1_000 }), 'RISK_LIMITS_INVALID');
});

test('executable quote validation rejects an abnormally wide spread', () => {
  const now = 1_000_000;
  const wide = { symbol: 'BTC/USD', bid: 99, ask: 103, quoteId: 'wide', quotedAt: now };
  assert.equal(core.validateQuote(wide, 'BTC/USD', now), 'QUOTE_SPREAD_TOO_WIDE');
  assert.equal(core.LIVE_ERROR_STATUS.QUOTE_SPREAD_TOO_WIDE, 409);
});
