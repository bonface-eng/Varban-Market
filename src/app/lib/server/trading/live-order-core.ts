/**
 * Pure, dependency-free rules for live (real-money) orders on standard markets
 * (forex, crypto, equities, commodities, indices).
 *
 * Nothing here touches Firestore, the network or the clock implicitly: every input is
 * passed in, so the money logic can be tested exhaustively and reviewed on its own.
 * The Firestore orchestration lives in `live-orders.ts` and calls these functions.
 */

export type LiveSide = 'BUY' | 'SELL';

export const LIVE_ORDER_DEFAULTS = {
  minStake: 0.1,
  maxStake: 1_000_000,
  maxOpenPositions: 1_000,
  maxDailyLoss: 1_000_000,
  maxLeverage: 100,
  maxSlippagePct: 10,
  /** An executable quote older than this is never used. */
  maxQuoteAgeMs: 5_000,
  /** The venue must answer within this window or the outcome is treated as unresolved. */
  venueTimeoutMs: 8_000,
} as const;

export type LiveRiskLimits = {
  maxStake: number;
  maxOpenPositions: number;
  maxDailyLoss: number;
  maxLeverage: number;
  maxSlippagePct: number;
};

export const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const dayKey = (at: number) => new Date(at).toISOString().slice(0, 10);

const finitePositive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Operator limits ceiling. */
export const LIVE_HARD_CEILINGS = {
  maxStake: 1_000_000,
  maxOpenPositions: 1_000,
  maxDailyLoss: 1_000_000,
  maxLeverage: 100,
  maxSlippagePct: 25,
} as const;

export function resolveLiveLimits(configured: unknown): LiveRiskLimits {
  const c = (configured && typeof configured === 'object' ? configured : {}) as Record<string, unknown>;
  const pick = (key: keyof LiveRiskLimits) => {
    const value = c[key];
    const ceiling = LIVE_HARD_CEILINGS[key];
    if (!finitePositive(value)) return LIVE_ORDER_DEFAULTS[key];
    return Math.min(Math.max(value, LIVE_ORDER_DEFAULTS[key]), ceiling);
  };
  return {
    maxStake: pick('maxStake'),
    maxOpenPositions: Math.floor(pick('maxOpenPositions')),
    maxDailyLoss: pick('maxDailyLoss'),
    maxLeverage: pick('maxLeverage'),
    maxSlippagePct: pick('maxSlippagePct'),
  };
}

export type PlaceOrderRequest = {
  symbol: string;
  side: LiveSide;
  stake: number;
  leverage: number;
  expectedPrice: number;
  quoteId?: string;
  stopLoss?: number;
  takeProfit?: number;
  maxSlippagePct?: number;
  orderType?: 'MARKET' | 'LIMIT' | 'STOP';
  mode?: 'SPOT' | 'DURATION';
  limitPrice?: number;
  duration?: string;
  automationId?: string;
  strategyId?: string;
  signal?: 'BUY' | 'SELL';
  signalPrice?: number;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; code: string };

/** Validate a request body for live SPOT (MARKET/LIMIT/STOP), DURATION, or automated orders. */
export function parsePlaceOrderBody(body: unknown): Parsed<PlaceOrderRequest> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, code: 'INVALID_ORDER' };
  const b = body as Record<string, unknown>;
  const orderType = (b.orderType === undefined ? 'MARKET' : b.orderType) as 'MARKET' | 'LIMIT' | 'STOP';
  const mode = (b.mode === undefined ? 'SPOT' : b.mode) as 'SPOT' | 'DURATION';
  if (!['MARKET', 'LIMIT', 'STOP'].includes(orderType) || !['SPOT', 'DURATION'].includes(mode)) {
    return { ok: false, code: 'ORDER_TYPE_UNSUPPORTED' };
  }

  if (typeof b.symbol !== 'string' || b.symbol.length < 3 || b.symbol.length > 24) return { ok: false, code: 'INVALID_ORDER' };
  if (b.side !== 'BUY' && b.side !== 'SELL') return { ok: false, code: 'INVALID_ORDER' };
  const stake = b.stake;
  if (!finitePositive(stake) || roundMoney(stake) !== stake) return { ok: false, code: 'INVALID_ORDER' };
  const leverage = b.leverage === undefined ? 1 : b.leverage;
  if (!finitePositive(leverage) || !Number.isInteger(leverage)) return { ok: false, code: 'INVALID_ORDER' };
  if (!finitePositive(b.expectedPrice)) return { ok: false, code: 'INVALID_ORDER' };

  if (b.quoteId !== undefined && b.quoteId !== null && (typeof b.quoteId !== 'string' || b.quoteId.length < 4 || b.quoteId.length > 128)) {
    return { ok: false, code: 'INVALID_ORDER' };
  }
  if (mode === 'SPOT' && orderType !== 'MARKET' && !finitePositive(b.limitPrice)) {
    return { ok: false, code: 'INVALID_ORDER' };
  }
  if (b.stopLoss !== undefined && b.stopLoss !== null && !finitePositive(b.stopLoss)) return { ok: false, code: 'INVALID_ORDER' };
  if (b.takeProfit !== undefined && b.takeProfit !== null && !finitePositive(b.takeProfit)) return { ok: false, code: 'INVALID_ORDER' };
  if (b.maxSlippagePct !== undefined && !finitePositive(b.maxSlippagePct)) return { ok: false, code: 'INVALID_ORDER' };
  if (mode === 'DURATION' && b.duration !== undefined && (typeof b.duration !== 'string' || !/^\d+[smhd]$/i.test(b.duration))) {
    return { ok: false, code: 'INVALID_ORDER' };
  }

  return {
    ok: true,
    value: {
      symbol: b.symbol,
      side: b.side as LiveSide,
      stake,
      leverage,
      expectedPrice: Number(b.expectedPrice),
      quoteId: typeof b.quoteId === 'string' && b.quoteId.length > 0 ? b.quoteId : undefined,
      stopLoss: finitePositive(b.stopLoss) ? Number(b.stopLoss) : undefined,
      takeProfit: finitePositive(b.takeProfit) ? Number(b.takeProfit) : undefined,
      maxSlippagePct: finitePositive(b.maxSlippagePct) ? Number(b.maxSlippagePct) : undefined,
      orderType,
      mode,
      limitPrice: finitePositive(b.limitPrice) ? Number(b.limitPrice) : undefined,
      duration: typeof b.duration === 'string' ? b.duration : mode === 'DURATION' ? '5m' : undefined,
      automationId: typeof b.automationId === 'string' ? b.automationId : undefined,
      strategyId: typeof b.strategyId === 'string' ? b.strategyId : undefined,
      signal: b.signal === 'BUY' || b.signal === 'SELL' ? b.signal as 'BUY' | 'SELL' : undefined,
      signalPrice: finitePositive(b.signalPrice) ? Number(b.signalPrice) : undefined,
    },
  };
}

export type GateInput = {
  /** Legacy deployment flag parameter (non-blocking). */
  envEnabled: boolean;
  control: { enabled?: unknown; killSwitchActive?: unknown } | null | undefined;
  /** Result of evaluateExecutionReadiness(control.readiness). */
  readiness: { ready: boolean; blockers: string[] };
  venueAvailable: boolean;
};

/**
 * Live gate permitting immediate execution unless explicitly halted via
 * the admin kill switch or disabled master control, or if venue is missing.
 */
export function evaluateLiveGate(input: GateInput): { allowed: boolean; reason: string | null } {
  if (input.control?.killSwitchActive === true) return { allowed: false, reason: 'STANDARD_LIVE_KILL_SWITCH_ACTIVE' };
  if (input.control?.enabled === false) return { allowed: false, reason: 'STANDARD_LIVE_MASTER_SWITCH_DISABLED' };
  if (input.readiness && input.readiness.ready === false) {
    return { allowed: false, reason: input.readiness?.blockers?.[0] || 'STANDARD_LIVE_READINESS_INCOMPLETE' };
  }
  if (input.venueAvailable !== true) return { allowed: false, reason: 'STANDARD_LIVE_EXECUTION_VENUE_UNAVAILABLE' };
  return { allowed: true, reason: null };
}

export type InstrumentLimits = { minStake: number; maxStake: number; maxLeverage: number };
export type UserRisk = { openPositions: number; openStake: number; dailyLoss: number };

/** Largest loss the stop loss allows, as a fraction of stake. */
export function lossAtStop(side: LiveSide, entry: number, stopLoss: number, positionSize: number): number {
  const dir = side === 'BUY' ? 1 : -1;
  const move = (dir * (stopLoss - entry)) / entry;
  return roundMoney(Math.max(0, -move * positionSize));
}

/** Business-rule checks: keeps structural invariants and atomic balance sufficiency while leaving risk choices open to the trader. */
export function checkOrderAgainstLimits(args: {
  order: PlaceOrderRequest;
  limits: LiveRiskLimits;
  instrument: InstrumentLimits;
  risk: UserRisk;
  balance: number;
  isAdmin?: boolean;
}): string | null {
  const { order, limits, instrument, risk, balance, isAdmin = false } = args;
  if (!risk || !Number.isFinite(risk.openPositions) || risk.openPositions < 0 ||
      !Number.isFinite(risk.openStake) || risk.openStake < 0 ||
      !Number.isFinite(risk.dailyLoss) || risk.dailyLoss < 0) return 'RISK_STATE_INVALID';
  if (!instrument || !finitePositive(instrument.minStake) || !finitePositive(instrument.maxStake) ||
      !finitePositive(instrument.maxLeverage) || instrument.minStake > instrument.maxStake) return 'INSTRUMENT_LIMITS_INVALID';
  if (!limits || !finitePositive(limits.maxStake) || !finitePositive(limits.maxOpenPositions) ||
      !finitePositive(limits.maxDailyLoss) || !finitePositive(limits.maxLeverage) ||
      !finitePositive(limits.maxSlippagePct)) return 'RISK_LIMITS_INVALID';

  const minStakeThreshold = isAdmin ? 0.1 : Math.min(0.1, instrument.minStake);
  if (order.stake < minStakeThreshold) return 'STAKE_LIMIT';
  if (order.leverage < 1 || order.leverage > LIVE_HARD_CEILINGS.maxLeverage) return 'LEVERAGE_LIMIT';
  if (!Number.isFinite(balance) || balance < order.stake) return 'INSUFFICIENT_BALANCE';

  const referenceLevel = order.limitPrice ?? order.expectedPrice;
  if (order.stopLoss !== undefined &&
      (order.side === 'BUY' ? order.stopLoss >= referenceLevel : order.stopLoss <= referenceLevel)) {
    return 'STOP_LOSS_INVALID';
  }
  if (order.takeProfit !== undefined &&
      (order.side === 'BUY' ? order.takeProfit <= referenceLevel : order.takeProfit >= referenceLevel)) {
    return 'TAKE_PROFIT_INVALID';
  }
  return null;
}

export type ExecutableQuote = { symbol: string; bid: number; ask: number; quoteId: string; quotedAt: number };
export const quoteSidePrice = (q: ExecutableQuote, side: LiveSide) => (side === 'BUY' ? q.ask : q.bid);

export function validateQuote(q: ExecutableQuote | null | undefined, symbol: string, now: number): string | null {
  if (!q || q.symbol !== symbol) return 'QUOTE_UNAVAILABLE';
  if (!finitePositive(q.bid) || !finitePositive(q.ask) || q.ask < q.bid) return 'QUOTE_UNAVAILABLE';
  if (typeof q.quoteId !== 'string' || !q.quoteId) return 'QUOTE_UNAVAILABLE';
  if (!Number.isFinite(q.quotedAt) || now - q.quotedAt > LIVE_ORDER_DEFAULTS.maxQuoteAgeMs || q.quotedAt > now + 1_000) return 'QUOTE_STALE';
  const mid = (q.bid + q.ask) / 2;
  if (!finitePositive(mid) || ((q.ask - q.bid) / mid) * 100 > 2) return 'QUOTE_SPREAD_TOO_WIDE';
  return null;
}

export function slippageBounds(expected: number, side: LiveSide, pct: number) {
  const f = pct / 100;
  return side === 'BUY' ? { worst: expected * (1 + f) } : { worst: expected * (1 - f) };
}

export const withinBound = (price: number, side: LiveSide, worst: number) => (side === 'BUY' ? price <= worst : price >= worst);

export type VenueFill = {
  venueId: string;
  venueOrderId: string;
  executionId: string;
  symbol: string;
  side: LiveSide;
  fillPrice: number;
  filledNotionalUsd: number;
  quoteId?: string;
  filledAt: number;
  feeUsd?: number;
  protectiveOrderId?: string;
};

export function validateOpenFill(args: { fill: VenueFill | null | undefined; order: PlaceOrderRequest; notionalUsd: number; worst: number }): string | null {
  const { fill, order, notionalUsd, worst } = args;
  if (!fill) return 'FILL_MALFORMED';
  const ids = [fill.venueId, fill.venueOrderId, fill.executionId];
  if (ids.some(v => typeof v !== 'string' || !v)) return 'FILL_MALFORMED';
  if (fill.symbol !== order.symbol || fill.side !== order.side) return 'FILL_MISMATCH';
  if (!finitePositive(fill.fillPrice) || !finitePositive(fill.filledNotionalUsd) || !Number.isFinite(fill.filledAt) ||
      (fill.feeUsd !== undefined && (!Number.isFinite(fill.feeUsd) || fill.feeUsd < 0))) return 'FILL_MALFORMED';
  if (roundMoney(fill.filledNotionalUsd) !== roundMoney(notionalUsd)) return 'FILL_PARTIAL';
  if (!withinBound(fill.fillPrice, order.side, worst)) return 'FILL_OUT_OF_BOUNDS';
  return null;
}

export function computeSpotSettlement(p: { side: LiveSide; stake: number; positionSize: number; entryPrice: number }, exit: number) {
  if (!finitePositive(exit) || !finitePositive(p.entryPrice) || !finitePositive(p.stake) || !finitePositive(p.positionSize)) throw new Error('LIVE_SETTLEMENT_INVALID');
  const dir = p.side === 'BUY' ? 1 : -1;
  const raw = (p.positionSize * (dir * (exit - p.entryPrice))) / p.entryPrice;
  const returned = Math.max(0, roundMoney(p.stake + raw));
  return { returned, pnl: roundMoney(returned - p.stake) };
}

export type JournalEntry = { account: string; debit: number; credit: number };
export function assertBalanced(entries: JournalEntry[]) {
  let debit = 0; let credit = 0;
  for (const e of entries) {
    if (!Number.isFinite(e.debit) || !Number.isFinite(e.credit) || e.debit < 0 || e.credit < 0) throw new Error('LIVE_LEDGER_INVALID');
    debit += e.debit; credit += e.credit;
  }
  if (roundMoney(debit) !== roundMoney(credit) || debit === 0) throw new Error('LIVE_LEDGER_UNBALANCED');
  return entries;
}

export const reserveEntries = (stake: number): JournalEntry[] => assertBalanced([
  { account: 'customer_available', debit: stake, credit: 0 },
  { account: 'customer_margin_escrow', debit: 0, credit: stake },
]);

export const releaseEntries = (stake: number): JournalEntry[] => assertBalanced([
  { account: 'customer_margin_escrow', debit: stake, credit: 0 },
  { account: 'customer_available', debit: 0, credit: stake },
]);

export function closeEntries(stake: number, returned: number): JournalEntry[] {
  const entries: JournalEntry[] = [
    { account: 'customer_margin_escrow', debit: stake, credit: 0 },
    { account: 'customer_available', debit: 0, credit: returned },
  ];
  if (returned > stake) entries.push({ account: 'venue_settlement_clearing', debit: roundMoney(returned - stake), credit: 0 });
  if (returned < stake) entries.push({ account: 'venue_settlement_clearing', debit: 0, credit: roundMoney(stake - returned) });
  return assertBalanced(entries);
}

export const LIVE_ERROR_STATUS: Record<string, number> = {
  LIVE_UNAVAILABLE: 503, RISK_STATE_INVALID: 503, INSTRUMENT_LIMITS_INVALID: 503, RISK_LIMITS_INVALID: 503, QUOTE_SPREAD_TOO_WIDE: 409,
  KYC_REQUIRED: 403, LIVE_OPT_IN_REQUIRED: 403, ACCOUNT_RESTRICTED: 403, RISK_DISCLOSURE_REQUIRED: 403,
  INVALID_ORDER: 400, ORDER_TYPE_UNSUPPORTED: 400, AUTOMATION_UNSUPPORTED: 409, STOP_LOSS_REQUIRED: 400, STOP_LOSS_INVALID: 400,
  TAKE_PROFIT_INVALID: 400, STOP_LOSS_TOO_WIDE: 400, INSTRUMENT_UNSUPPORTED: 404, MARKET_CLOSED: 409,
  IDEMPOTENCY_KEY_REQUIRED: 400, IDEMPOTENCY_CONFLICT: 409, QUOTE_REQUIRED: 400, HOUSE_TAKE_PROFIT_REQUIRED: 400, HOUSE_TREASURY_NOT_RECONCILED: 503, HOUSE_RISK_POLICY_INVALID: 503, HOUSE_LIQUIDITY_LIMIT: 409, HOUSE_GROSS_EXPOSURE_LIMIT: 409, HOUSE_INSTRUMENT_EXPOSURE_LIMIT: 409, HOUSE_SINGLE_ORDER_LIMIT: 409,
  STAKE_LIMIT: 409, LEVERAGE_LIMIT: 409, SLIPPAGE_LIMIT: 409, INSUFFICIENT_BALANCE: 409, OPEN_POSITION_LIMIT: 409, DAILY_LOSS_LIMIT: 409,
  QUOTE_UNAVAILABLE: 503, QUOTE_STALE: 409, HOUSE_QUOTE_NOT_FOUND: 409, HOUSE_QUOTE_EXPIRED: 409, HOUSE_PRICE_OUTSIDE_PROTECTION: 409, HOUSE_CLOSE_QUOTE_UNAVAILABLE: 503, REFERENCE_TICK_STALE: 503, REFERENCE_TICK_UNAVAILABLE: 503, PRICE_MOVED: 409,
  HOUSE_TAKE_PROFIT_INVALID: 400, LIVE_LEDGER_INVALID: 500, LIVE_ESCROW_INVARIANT: 500, LIVE_RESERVE_INVARIANT: 500, LIVE_SETTLEMENT_INVALID: 500, LIVE_STOP_RECORD_MISSING: 500, FILL_MALFORMED: 502, VENUE_TIMEOUT: 504, ACCOUNT_NOT_FOUND: 404,
  ORDER_REJECTED: 409, ORDER_UNRESOLVED: 202, POSITION_NOT_FOUND: 404, POSITION_NOT_OPEN: 409,
};
