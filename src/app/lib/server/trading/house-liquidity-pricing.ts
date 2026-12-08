/**
 * Pure pricing and capacity rules for Varban acting as principal against its
 * own reconciled house-liquidity pool. Approved market-data providers are
 * reference-price sources, never the counterparty or executable quote source.
 *
 * This module deliberately does not persist balances or reserve capital.
 * Those operations must be atomic in the authoritative Firestore ledger before
 * this policy can be used by a live order route.
 */

export const HOUSE_LIQUIDITY_CEILING_USD = 100_000_000;
export const MAX_REFERENCE_AGE_MS = 5_000;
export const MAX_HOUSE_SPREAD_BPS = 500;
export const MAX_TREASURY_RECONCILIATION_AGE_MS = 24 * 60 * 60 * 1_000;

export type ReferenceProvider = 'FINNHUB' | 'DERIV' | 'BINANCE' | 'VARBAN_REFERENCE';

export type ReferenceTick = {
  provider: ReferenceProvider;
  symbol: string;
  price: number;
  sourceTimestamp: number;
  receivedAt: number;
  sourceEventId: string;
};

export type AdminSpreadPolicy = {
  enabled: boolean;
  spreadBps: number;
  minSpreadBps: number;
  maxSpreadBps: number;
  version: number;
};

export type HouseExecutableQuote = {
  provider: 'VARBAN_HOUSE';
  referenceProvider: ReferenceProvider;
  symbol: string;
  referencePrice: number;
  bid: number;
  ask: number;
  spreadBps: number;
  quoteId: string;
  referenceEventId: string;
  referenceTimestamp: number;
  quotedAt: number;
  spreadPolicyVersion: number;
};

export type HouseCapacityState = {
  /** Capital confirmed by treasury reconciliation; never a configured seed value. */
  verifiedCapitalUsd: number;
  reconciledAt: number;
  grossOpenExposureUsd: number;
  reservedLiquidityUsd: number;
  instrumentGrossExposureUsd: number;
  instrumentReservedLiquidityUsd: number;
};

export type HouseCapacityPolicy = {
  maxGrossExposurePct: number;
  maxInstrumentExposurePct: number;
  maxSingleOrderUsd: number;
};

export type HouseCapacityDecision =
  | { allowed: true; availableLiquidityUsd: number; projectedGrossExposureUsd: number; projectedInstrumentExposureUsd: number }
  | { allowed: false; code: string };

const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const nonNegative = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

export function validateReferenceTick(
  tick: ReferenceTick | null | undefined,
  expectedSymbol: string,
  now: number,
): string | null {
  if (!tick || !['FINNHUB', 'DERIV', 'BINANCE', 'VARBAN_REFERENCE'].includes(tick.provider) || tick.symbol !== expectedSymbol ||
      !positive(tick.price) || !positive(tick.sourceTimestamp) ||
      !positive(tick.receivedAt) || typeof tick.sourceEventId !== 'string' || !tick.sourceEventId) {
    return 'REFERENCE_TICK_INVALID';
  }
  if (!Number.isFinite(now) || now <= 0 || tick.sourceTimestamp > now + 1_000 ||
      tick.receivedAt > now + 1_000 || now - tick.sourceTimestamp > MAX_REFERENCE_AGE_MS ||
      now - tick.receivedAt > MAX_REFERENCE_AGE_MS) return 'REFERENCE_TICK_STALE';
  return null;
}

export function validateAdminSpreadPolicy(policy: AdminSpreadPolicy | null | undefined): string | null {
  if (!policy || policy.enabled !== true) return 'SPREAD_POLICY_DISABLED';
  if (!positive(policy.spreadBps) || !nonNegative(policy.minSpreadBps) ||
      !positive(policy.maxSpreadBps) || !Number.isInteger(policy.version) || policy.version < 1) {
    return 'SPREAD_POLICY_INVALID';
  }
  if (policy.maxSpreadBps > MAX_HOUSE_SPREAD_BPS ||
      policy.minSpreadBps > policy.spreadBps || policy.spreadBps > policy.maxSpreadBps) {
    return 'SPREAD_POLICY_OUT_OF_BOUNDS';
  }
  return null;
}

/** Builds Varban's firm two-sided price around an approved, fresh reference tick. */
export function buildHouseExecutableQuote(args: {
  tick: ReferenceTick;
  expectedSymbol: string;
  spreadPolicy: AdminSpreadPolicy;
  quoteId: string;
  now: number;
}): HouseExecutableQuote {
  const tickError = validateReferenceTick(args.tick, args.expectedSymbol, args.now);
  if (tickError) throw new Error(tickError);
  const spreadError = validateAdminSpreadPolicy(args.spreadPolicy);
  if (spreadError) throw new Error(spreadError);
  if (typeof args.quoteId !== 'string' || args.quoteId.length < 8 || args.quoteId.length > 128) {
    throw new Error('QUOTE_ID_INVALID');
  }

  const halfSpread = args.spreadPolicy.spreadBps / 20_000;
  const bid = args.tick.price * (1 - halfSpread);
  const ask = args.tick.price * (1 + halfSpread);
  if (!positive(bid) || !positive(ask) || ask <= bid) throw new Error('HOUSE_QUOTE_INVALID');

  return {
    provider: 'VARBAN_HOUSE',
    referenceProvider: args.tick.provider,
    symbol: args.expectedSymbol,
    referencePrice: args.tick.price,
    bid,
    ask,
    spreadBps: args.spreadPolicy.spreadBps,
    quoteId: args.quoteId,
    referenceEventId: args.tick.sourceEventId,
    referenceTimestamp: args.tick.sourceTimestamp,
    quotedAt: args.now,
    spreadPolicyVersion: args.spreadPolicy.version,
  };
}

/**
 * Checks principal exposure against treasury-confirmed capital. This is a
 * preflight decision only; the caller must repeat it and reserve capacity
 * atomically in Firestore at order acceptance.
 */
export function assessHouseCapacity(args: {
  state: HouseCapacityState;
  policy: HouseCapacityPolicy;
  requestedNotionalUsd: number;
  requestedLiquidityUsd?: number;
  now: number;
}): HouseCapacityDecision {
  const { state, policy, requestedNotionalUsd, now } = args;
  const requestedLiquidityUsd = args.requestedLiquidityUsd ?? requestedNotionalUsd;
  if (!state || !positive(state.verifiedCapitalUsd) ||
      state.verifiedCapitalUsd > HOUSE_LIQUIDITY_CEILING_USD ||
      !positive(state.reconciledAt) || now < state.reconciledAt ||
      now - state.reconciledAt > MAX_TREASURY_RECONCILIATION_AGE_MS ||
      !nonNegative(state.grossOpenExposureUsd) ||
      !nonNegative(state.reservedLiquidityUsd) ||
      !nonNegative(state.instrumentGrossExposureUsd) ||
      !nonNegative(state.instrumentReservedLiquidityUsd)) return { allowed: false, code: 'HOUSE_TREASURY_NOT_RECONCILED' };
  if (!policy || !positive(policy.maxGrossExposurePct) || policy.maxGrossExposurePct > 100 ||
      !positive(policy.maxInstrumentExposurePct) || policy.maxInstrumentExposurePct > 100 ||
      !positive(policy.maxSingleOrderUsd) || policy.maxSingleOrderUsd > state.verifiedCapitalUsd ||
      !positive(requestedNotionalUsd) || !positive(requestedLiquidityUsd)) return { allowed: false, code: 'HOUSE_RISK_POLICY_INVALID' };
  if (requestedNotionalUsd > policy.maxSingleOrderUsd) return { allowed: false, code: 'HOUSE_SINGLE_ORDER_LIMIT' };

  const grossLimit = state.verifiedCapitalUsd * policy.maxGrossExposurePct / 100;
  const instrumentLimit = state.verifiedCapitalUsd * policy.maxInstrumentExposurePct / 100;
  const projectedGrossExposureUsd = state.grossOpenExposureUsd + requestedNotionalUsd;
  const projectedInstrumentExposureUsd = state.instrumentGrossExposureUsd + requestedNotionalUsd;
  const availableLiquidityUsd = Math.max(0, state.verifiedCapitalUsd - state.reservedLiquidityUsd);

  if (projectedGrossExposureUsd > grossLimit || projectedGrossExposureUsd > state.verifiedCapitalUsd) {
    return { allowed: false, code: 'HOUSE_GROSS_EXPOSURE_LIMIT' };
  }
  if (projectedInstrumentExposureUsd > instrumentLimit) {
    return { allowed: false, code: 'HOUSE_INSTRUMENT_EXPOSURE_LIMIT' };
  }
  if (requestedLiquidityUsd > availableLiquidityUsd) return { allowed: false, code: 'HOUSE_LIQUIDITY_LIMIT' };
  if (state.instrumentReservedLiquidityUsd + requestedLiquidityUsd > instrumentLimit) return { allowed: false, code: 'HOUSE_INSTRUMENT_LIQUIDITY_LIMIT' };

  return { allowed: true, availableLiquidityUsd, projectedGrossExposureUsd, projectedInstrumentExposureUsd };
}


export function houseTreasuryReadinessBlockers(control: Record<string, any>, now = Date.now()): string[] {
  const treasury = control?.treasury || {};
  const reconciledAt = typeof treasury.reconciledAt === "number"
    ? treasury.reconciledAt : Date.parse(String(treasury.reconciledAt || ""));
  const blockers: string[] = [];
  if (treasury.status !== "RECONCILED" || !String(treasury.reconciliationId || "").trim() ||
      !positive(Number(treasury.verifiedCapitalUsd)) || Number(treasury.verifiedCapitalUsd) > HOUSE_LIQUIDITY_CEILING_USD ||
      !positive(reconciledAt) || now < reconciledAt || now - reconciledAt > MAX_TREASURY_RECONCILIATION_AGE_MS ||
      typeof treasury.evidenceRef !== "string" || treasury.evidenceRef.trim().length < 8 ||
      !/^[a-f0-9]{64}$/i.test(String(treasury.evidenceSha256 || "")) ||
      !treasury.reconciledBy || !treasury.verifiedBy || treasury.reconciledBy === treasury.verifiedBy) {
    blockers.push("House treasury funding evidence is missing, stale or not independently reconciled.");
  }
  const stopWorker = control?.stopWorker || {};
  if (stopWorker.status !== "HEALTHY" || !positive(Number(stopWorker.lastHeartbeatAt)) ||
      now < Number(stopWorker.lastHeartbeatAt) || now - Number(stopWorker.lastHeartbeatAt) > 90_000) {
    blockers.push("Standard stop-loss worker heartbeat is missing, stale or degraded.");
  }
  const policy = control?.houseRiskPolicy;
  if (!policy || !positive(Number(policy.maxGrossExposurePct)) || Number(policy.maxGrossExposurePct) > 100 ||
      !positive(Number(policy.maxInstrumentExposurePct)) || Number(policy.maxInstrumentExposurePct) > 100 ||
      !positive(Number(policy.maxSingleOrderUsd)) || Number(policy.maxSingleOrderUsd) > Number(treasury.verifiedCapitalUsd || 0)) {
    blockers.push("House gross, instrument and single-order exposure limits are not configured.");
  }
  return blockers;
}

/** Backward-compatible alias for existing Finnhub-specific tests and adapters. */
export const validateFinnhubReferenceTick = validateReferenceTick;
