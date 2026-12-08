'use client';

/**
 * Client helpers for real-account trading. The browser is presentation-only:
 * every live order, balance change and position is created by the server APIs,
 * which refuse unless the operator gates, KYC and the user's opt-in all pass.
 */
import { useCallback, useEffect, useState } from 'react';
import { useUser } from '@/firebase';
import { authFetch } from './auth-fetch';

export type LiveMarket = 'standard' | 'derived';

export interface LiveStatus {
  market: LiveMarket;
  available: boolean;
  /** Whether this user has accepted the current disclosure version. */
  disclosureAccepted: boolean;
  /** Current account, consent, venue or operational blocker; never a market-session status. */
  availabilityReason: string | null;
  optedIn: boolean;
  kycVerified: boolean;
  requiredDisclosureVersion: string | null;
  limits: { maxStake: number; maxLeverage: number; maxSlippagePct: number } | null;
}

export type LiveResult = { ok: true; id: string; pending?: boolean; message?: string } | { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  LIVE_UNAVAILABLE: 'Live trading status could not be verified. Please try again shortly.',
  STANDARD_LIVE_EXECUTION_VENUE_UNAVAILABLE: 'The market may be open, but no approved live execution venue is connected. Real-money orders remain disabled.',
  STANDARD_LIVE_KILL_SWITCH_ACTIVE: 'Live execution is paused by the platform risk control.',
  STANDARD_LIVE_MASTER_SWITCH_DISABLED: 'Live execution is disabled by the platform.',
  STANDARD_LIVE_READINESS_INCOMPLETE: 'Live execution is waiting for required operational checks.',
  KYC_REQUIRED: 'Complete identity verification to trade with real money.',
  LIVE_OPT_IN_REQUIRED: 'Turn on live trading for this market and accept the risk disclosure first.',
  ACCOUNT_RESTRICTED: 'Your account cannot place live trades right now.',
  RISK_DISCLOSURE_REQUIRED: 'Read and accept the current risk disclosure to continue.',
  INVALID_ORDER: 'This order is not valid. Check the amount and prices.',
  ORDER_TYPE_UNSUPPORTED: 'Live accounts support market orders only.',
  AUTOMATION_UNSUPPORTED: 'Automation is not available on live accounts.',
  STOP_LOSS_REQUIRED: 'A stop loss is required for live trades.',
  HOUSE_TAKE_PROFIT_REQUIRED: 'Set a take-profit price to cap Varban house exposure.',
  HOUSE_TREASURY_NOT_RECONCILED: 'The house treasury has not completed independent funding reconciliation.',
  HOUSE_RISK_POLICY_INVALID: 'House risk limits are not configured.',
  HOUSE_GROSS_EXPOSURE_LIMIT: 'House exposure capacity has been reached.',
  HOUSE_INSTRUMENT_EXPOSURE_LIMIT: 'Exposure capacity for this market has been reached.',
  HOUSE_SINGLE_ORDER_LIMIT: 'This order exceeds the house single-order limit.',
  QUOTE_REQUIRED: 'A current server-issued house quote is required.',
  QUOTE_UNAVAILABLE: 'A house quote is unavailable for this market.',
  QUOTE_STALE: 'The house quote expired. Wait for a fresh quote and try again.',
  REFERENCE_TICK_STALE: 'The reference market feed is stale; no live fill is permitted.',
  REFERENCE_TICK_UNAVAILABLE: 'The reference market feed is unavailable.',
  HOUSE_LIQUIDITY_LIMIT: 'The house has insufficient unreserved liquidity for this order.',
  HOUSE_PRICE_OUTSIDE_PROTECTION: 'The market moved outside your maximum execution price.',
  DERIV_PROPOSAL_REQUIRED: 'A fresh Deriv proposal is required before placing this contract.',
  DERIV_PROPOSAL_NOT_FOUND: 'The Deriv proposal has expired. Refresh the quote.',
  DERIV_PROPOSAL_STALE: 'The Deriv quote expired or no longer matches the selected contract. Refresh and retry.',
  DERIV_CONTRACT_NOT_OFFERED: 'Deriv does not offer this contract type for the selected symbol.',
  DERIV_DURATION_NOT_OFFERED: 'Deriv does not offer this duration for the selected contract.',
  DERIV_ENTRY_TICK_STALE: 'The Deriv entry tick is stale. Wait for a fresh market tick.',
  DERIV_SYMBOL_NOT_SYNTHETIC_OR_UNAVAILABLE: 'This symbol is not an active Deriv synthetic index.',
  STOP_LOSS_INVALID: 'The stop loss is on the wrong side of the entry price.',
  TAKE_PROFIT_INVALID: 'The take profit is on the wrong side of the entry price.',
  STOP_LOSS_TOO_WIDE: 'Your stop loss could lose more than the amount you are trading. Move it closer.',
  INSTRUMENT_UNSUPPORTED: 'This instrument is not available for live trading.',
  MARKET_CLOSED: 'This market is closed.',
  IDEMPOTENCY_KEY_REQUIRED: 'Could not safely send this order. Please try again.',
  IDEMPOTENCY_CONFLICT: 'This order key was already used for a different order.',
  STAKE_LIMIT: 'The amount is outside the live trading limits.',
  LEVERAGE_LIMIT: 'This leverage is above the live trading limit.',
  SLIPPAGE_LIMIT: 'The allowed price slippage is above the live limit.',
  INSUFFICIENT_BALANCE: 'Your live balance is too low for this amount.',
  OPEN_POSITION_LIMIT: 'You have reached the maximum number of open live positions.',
  DAILY_LOSS_LIMIT: 'You have reached today’s live loss limit.',
  PRICE_MOVED: 'The price moved beyond your allowed slippage. Nothing was traded.',
  ORDER_REJECTED: 'The order was not filled and no funds were used.',
  ORDER_UNRESOLVED: 'Your order is being confirmed. Your funds stay reserved until it is settled. Do not resubmit.',
  POSITION_NOT_FOUND: 'Position not found.',
  POSITION_NOT_OPEN: 'This position is no longer open.',
  USER_RISK_LIMIT: 'This would exceed your live risk limit.',
  MODEL_VALIDATION_REQUIRED: 'This contract is temporarily unavailable.',
  TREASURY_RECONCILIATION_MISMATCH: 'System under maintenance. Live trading is temporarily unavailable.',
  CONTRACT_LIMIT: 'You have reached the live contract limit.',
  LIABILITY_LIMIT: 'This contract is temporarily unavailable.',
  RISK_REJECTED: 'This contract was declined by risk controls.',
};

export function liveErrorMessage(code: unknown): string {
  const key = typeof code === 'string' ? code : '';
  if (MESSAGES[key]) return MESSAGES[key];
  // Derived approval gates may provide a reviewed, human-readable blocker rather than a code.
  if (key && !/^[A-Z0-9_]+$/.test(key)) return key;
  return MESSAGES.LIVE_UNAVAILABLE;
}

/** A fresh idempotency key per order attempt; reuse it only to retry the same attempt. */
export function newIdempotencyKey(): string {
  const c: any = typeof crypto !== 'undefined' ? crypto : null;
  if (c?.randomUUID) return `ord-${c.randomUUID()}`;
  return `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function useLiveTrading(market: LiveMarket, enabled = true) {
  const { user } = useUser();
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user || !enabled) return;
    setLoading(true);
    try {
      const res = await authFetch(user, `/api/trade/live/status?market=${market}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error('status');
      setStatus(data as LiveStatus);
      setError(null);
    } catch {
      setStatus(null);
      setError(liveErrorMessage('LIVE_UNAVAILABLE'));
    } finally {
      setLoading(false);
    }
  }, [user, market, enabled]);

  useEffect(() => { void refresh(); }, [refresh]);

  const setOptIn = useCallback(async (opts: { enabled: boolean; riskAcknowledged?: boolean }): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!user) return { ok: false, error: 'Please sign in again.' };
    try {
      const url = market === 'standard' ? '/api/trade/live/opt-in' : '/api/derived/live/opt-in';
      const res = await authFetch(user, url, {
        method: 'POST',
        body: JSON.stringify({
          enabled: opts.enabled,
          riskAcknowledged: opts.riskAcknowledged === true,
          disclosureVersion: status?.requiredDisclosureVersion || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: liveErrorMessage(data?.error) };
      await refresh();
      return { ok: true };
    } catch {
      return { ok: false, error: liveErrorMessage('LIVE_UNAVAILABLE') };
    }
  }, [user, market, status?.requiredDisclosureVersion, refresh]);

  const ready = !!status && status.available;

  return { status, loading, error, refresh, setOptIn, ready };
}

export interface LiveOrderInput {
  symbol: string;
  side: 'BUY' | 'SELL';
  stake: number;
  leverage: number;
  expectedPrice: number;
  quoteId?: string;
  mode?: 'SPOT' | 'DURATION';
  orderType?: 'MARKET' | 'LIMIT' | 'STOP';
  limitPrice?: number;
  duration?: string;
  stopLoss?: number;
  takeProfit?: number;
  maxSlippagePct?: number;
  automationId?: string;
  strategyId?: string;
  signal?: 'BUY' | 'SELL';
  signalPrice?: number;
}

type AuthUser = { getIdToken: () => Promise<string> } | null | undefined;

const inFlight = new Set<string>();

/** Send a real-money order. `idempotencyKey` must be reused if the same attempt is retried. */
export async function placeLiveTrade(user: AuthUser, order: LiveOrderInput, idempotencyKey: string): Promise<LiveResult> {
  if (!user) return { ok: false, error: 'Please sign in again to trade.' };
  if (inFlight.has(idempotencyKey)) return { ok: false, error: 'This order is already being processed.' };
  inFlight.add(idempotencyKey);
  try {
    const res = await authFetch(user, '/api/trade/live/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(order),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 202) return { ok: true, id: String(data?.position?.id || data?.intentId || ''), pending: true, message: liveErrorMessage('ORDER_UNRESOLVED') };
    if (!res.ok || data?.ok !== true) return { ok: false, error: liveErrorMessage(data?.error) };
    return { ok: true, id: String(data?.position?.id || data?.intentId || '') };
  } catch {
    return { ok: false, error: 'We could not confirm this order. Check your open positions before trying again.' };
  } finally {
    inFlight.delete(idempotencyKey);
  }
}

export async function closeLiveTrade(user: AuthUser, positionId: string): Promise<LiveResult> {
  if (!user) return { ok: false, error: 'Please sign in again.' };
  try {
    const res = await authFetch(user, `/api/trade/live/orders/${encodeURIComponent(positionId)}/close`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.status === 202) return { ok: true, id: positionId, pending: true, message: liveErrorMessage('ORDER_UNRESOLVED') };
    if (!res.ok || data?.ok !== true) return { ok: false, error: liveErrorMessage(data?.error) };
    return { ok: true, id: positionId };
  } catch {
    return { ok: false, error: 'We could not confirm the close. Check your positions before trying again.' };
  }
}
