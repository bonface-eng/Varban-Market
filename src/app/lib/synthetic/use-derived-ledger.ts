'use client';

import { useCallback, useMemo, useRef } from 'react';
import { useUser } from '@/firebase';
import { usePositions } from '../use-positions';
import { adoptRemoteBalance } from '../demo-wallet';
import { authFetch } from '../auth-fetch';
import { liveErrorMessage, newIdempotencyKey } from '../live-trading';
import type { Tick } from './use-synthetic-feed';
import {
  DerivedContract, ContractSide, ContractType, DurationUnit,
  didWin,
} from './derived-contracts';

export interface PlaceParams {
  symbol: string;
  type: ContractType;
  side: ContractSide;
  digit: number;
  stake: number;
  duration: number;
  unit: DurationUnit;
  quoteId?: string;
  displayEntryTick?: number;
  automationId?: string;
  strategyId?: string;
  signal?: 'BUY' | 'SELL';
  signalPrice?: number;
}

function finalTickOf(c: { entryTick: number; duration: number; unit: DurationUnit; finalTick?: number }) {
  if (Number.isSafeInteger(c.finalTick)) return Number(c.finalTick);
  const ms = c.unit === 'ticks' ? c.duration * 500 : c.duration * (c.unit === 's' ? 1_000 : c.unit === 'm' ? 60_000 : c.unit === 'h' ? 3_600_000 : 86_400_000);
  return c.entryTick + Math.max(1, Math.round(ms / 500));
}

function fromDoc(p: any): DerivedContract {
  const live = p.isDemo === false || p.mode === 'REAL';
  return {
    id: p.id, symbol: p.instrument, type: p.type as ContractType, side: p.side as ContractSide, digit: p.digit ?? 0,
    stake: p.stake, multiplier: p.multiplier, payout: p.payout,
    entryPrice: p.entryPrice, entryTick: p.entryTick, finalTick: p.finalTick ?? null, entryTime: p.entryTime ?? p.timestamp,
    duration: Number(p.duration), unit: p.unit as DurationUnit, mode: live ? 'REAL' : 'DEMO',
    status: p.status === 'Open' ? 'OPEN' : (p.result as DerivedContract['status']) || 'LOST',
    resetPrice: p.resetPrice, resetTick: p.resetTick,
    exitPrice: p.exitPrice, exitTime: p.closedAt, pnl: p.profit, earlyExit: p.earlyExit,
  };
}

/**
 * The browser is a presentation client only. Contract creation, pricing, risk,
 * balance mutation, early close and settlement are handled by authenticated APIs.
 */
export function useDerivedLedger(symbol: string, _ticks: Tick[], _lastTick: Tick | null, accountMode: 'REAL' | 'DEMO' = 'DEMO') {
  const { user } = useUser();
  const isLive = accountMode === 'REAL';
  const { all } = usePositions(accountMode);
  // Retries of the same live order reuse one key so a timeout can never double-charge.
  const liveKey = useRef<{ sig: string; key: string } | null>(null);
  const contracts = useMemo(() => all.filter(p => p.kind === 'DERIVED').map(fromDoc), [all]);
  const placing = useRef(false);
  const busy = useRef(new Set<string>());

  const place = useCallback(async (p: PlaceParams): Promise<{ ok: true; contract: DerivedContract } | { ok: false; error: string }> => {
    if (!user) return { ok: false, error: 'Please sign in again to trade.' };
    if (placing.current) return { ok: false, error: 'An order is already being processed. Please wait.' };
    if (!Number.isFinite(p.stake) || p.stake < 1) return { ok: false, error: 'Minimum stake is $1.' };
    if (!Number.isInteger(p.digit) || p.digit < 0 || p.digit > 9) return { ok: false, error: 'Choose a digit from 0 to 9.' };

    placing.current = true;
    try {
      const sig = JSON.stringify([p.symbol, p.type, p.side, p.digit, p.stake, p.duration, p.unit]);
      let headers: Record<string, string> | undefined;
      if (isLive) {
        if (liveKey.current?.sig !== sig) liveKey.current = { sig, key: newIdempotencyKey() };
        headers = { 'Idempotency-Key': liveKey.current.key };
      }
      const response = await authFetch(user, isLive ? '/api/derived/live/contracts' : '/api/derived/contracts', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          symbol: p.symbol, type: p.type, side: p.side, digit: p.digit,
          stake: p.stake, duration: p.duration, unit: p.unit, quoteId: p.quoteId, displayEntryTick: p.displayEntryTick, automationId: p.automationId,
          strategyId: p.strategyId, signal: p.signal, signalPrice: p.signalPrice,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) return { ok: false, error: isLive ? liveErrorMessage(result.error) : (result.error || 'The server rejected this contract.') };
      liveKey.current = null;
      // Real balances come from the account document; only the practice wallet is adopted here.
      if (!isLive && Number.isFinite(result.balance)) adoptRemoteBalance(result.balance);
      return { ok: true, contract: result.contract as DerivedContract };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'The Derived service is unavailable.' };
    } finally {
      placing.current = false;
    }
  }, [user, isLive]);

  const closeEarly = useCallback(async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!user) return { ok: false, error: 'Please sign in again to close this contract.' };
    if (busy.current.has(id)) return { ok: false, error: 'This contract is already being closed.' };
    busy.current.add(id);
    try {
      const response = await authFetch(user, `${isLive ? '/api/derived/live/contracts' : '/api/derived/contracts'}/${encodeURIComponent(id)}/close`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        return { ok: false, error: result.error || 'Could not close this contract.' };
      }
      if (!isLive && Number.isFinite(result.balance)) adoptRemoteBalance(result.balance);
      return { ok: true };
    } catch (error) {
      console.error('[Derived contract close]', error);
      return { ok: false, error: error instanceof Error ? error.message : 'Could not close this contract.' };
    } finally {
      busy.current.delete(id);
    }
  }, [user, isLive]);

  const open = useMemo(() => contracts.filter(c => c.status === 'OPEN'), [contracts]);
  const history = useMemo(() => contracts.filter(c => c.status !== 'OPEN'), [contracts]);

  return { open, history, place, closeEarly };
}

export function toLedgerRows(open: DerivedContract[], history: DerivedContract[], lastTick: Tick | null) {
  const label = (c: DerivedContract) => `${c.side.replace('_', ' ')}${['MATCHES_DIFFERS', 'OVER_UNDER'].includes(c.type) ? ` ${c.digit}` : ''}`;

  const positions = open.map(c => {
    const isLiveTickContract = c.mode === "REAL" && c.unit === "ticks";
    const hasAuthoritativeFinalTick = !isLiveTickContract && Number.isSafeInteger(c.finalTick);
    const finalTick = isLiveTickContract ? null : hasAuthoritativeFinalTick ? Number(c.finalTick) : finalTickOf(c);
    const left = finalTick !== null && lastTick ? Math.max(0, finalTick - lastTick.tick) : undefined;
    const elapsedMs = Math.max(0, Date.now() - c.entryTime);
    const remainingMs = Math.max(0, c.duration * (c.unit === "s" ? 1_000 : c.unit === "m" ? 60_000 : c.unit === "h" ? 3_600_000 : c.unit === "d" ? 86_400_000 : 500) - elapsedMs);
    const remainingLabel = c.unit === "ticks"
      ? (isLiveTickContract ? "Settling on Deriv ticks" : left === undefined ? "---" : String(left) + " ticks")
      : Math.ceil(remainingMs / 1000) + "s";
    const winningNow = lastTick ? didWin({
      type: c.type, side: c.side, digit: c.digit, entryPrice: c.entryPrice,
      resetPrice: c.resetPrice || lastTick.price, exitPrice: lastTick.price,
    }) : false;

    return {
      id: c.id, instrument: c.symbol, vector: label(c), entryPrice: c.entryPrice, stake: c.stake, payout: c.payout, entryTime: c.entryTime, entryTick: c.entryTick, duration: c.duration, unit: c.unit, type: c.type, side: c.side, digit: c.digit,
      currentPrice: lastTick?.price ?? c.entryPrice,
      remaining: remainingLabel,
      elapsed: c.unit === "ticks" ? (lastTick ? String(Math.max(0, lastTick.tick - c.entryTick)) + " ticks" : "Waiting for feed") : Math.floor(elapsedMs / 1000) + "s",
      floating: Math.round(((winningNow ? c.payout : 0) - c.stake) * 100) / 100,
    };
  });

  const hist = history.map(c => ({
    id: c.id, instrument: c.symbol, vector: label(c), entryPrice: c.entryPrice, exitPrice: c.exitPrice, stake: c.stake,
    timestamp: c.exitTime ?? c.entryTime, entryTime: c.entryTime, exitTime: c.exitTime, duration: c.duration, unit: c.unit, type: c.type, side: c.side, digit: c.digit, pnl: c.pnl ?? 0, earlyExit: c.earlyExit,
  }));

  return { positions, history: hist };
}

export function toContractLines(open: DerivedContract[], symbol: string) {
  return open.filter(c => c.symbol === symbol).map(c => ({
    id: c.id, price: c.entryPrice, label: `${c.side.replace('_', ' ')} $${c.stake}`,
    color: ['RISE', 'EVEN', 'MATCHES', 'OVER', 'RESET_CALL'].includes(c.side) ? '#2D7D34' : '#C43D3D',
  }));
}
