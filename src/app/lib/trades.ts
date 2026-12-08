'use client';

/**
 * @fileOverview Trade helpers. The only place that writes positions.
 * Hardened with defensive null-guards and atomic balance management.
 */

import { doc, setDoc, updateDoc, deleteDoc, runTransaction, Firestore } from 'firebase/firestore';
import { setPracticeBalance } from './demo-wallet';
import type { AccountMode } from './use-account-mode';
import { cleanFirestoreData } from './firestore-clean';
import { AVAILABLE_INSTRUMENTS } from './instruments';

/** Share of the stake paid on top of it when a timed trade wins. */
export const DURATION_PAYOUT_RATE = 0.85;
/** A timed trade found this long after its end time is cancelled and refunded instead of settled. */
export const LATE_SETTLE_LIMIT_MS = 60_000;

export interface Position {
  id: string;
  instrument: string;
  vector: string;
  stake: number;
  entryPrice: number;
  exitPrice?: number;
  profit?: number;
  status: 'Open' | 'Pending' | 'Closed';
  isDemo: boolean;
  timestamp: number;
  openedAt?: number;
  closedAt?: number;
  closeReason?: string;
  kind: 'SPOT' | 'DURATION' | 'DERIVED';
  orderType?: 'MARKET' | 'LIMIT' | 'STOP';
  limitPrice?: number;
  sl?: number;
  tp?: number;
  leverage?: number;
  positionSize?: number;
  duration?: string;
  expiresAt?: number;
  earlyExit?: boolean;
  algorithmAudit?: any[];
  pricing?: any;
  [extra: string]: any;
}

export type TradeResult = { ok: true; id: string } | { ok: false; error: string };

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Firestore rejects `undefined`; drop those keys. */
export function clean<T extends Record<string, any>>(o: T): T {
  return cleanFirestoreData(o);
}

export function newId(): string {
  return `VRB-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function parseDurationMs(d?: string): number {
  const m = /^(\d+)\s*([smhd])$/i.exec((d || '').trim());
  if (!m) return 5 * 60_000;
  const n = parseInt(m[1], 10);
  return n * ({ s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 } as Record<string, number>)[m[2].toLowerCase()];
}

export function spotResult(p: Pick<Position, 'vector' | 'stake' | 'entryPrice' | 'positionSize'>, exit: number) {
  if (!p || exit === undefined || exit === null || isNaN(exit) || !Number.isFinite(exit)) return { returned: 0, profit: 0 };
  const dir = p.vector === 'BUY' ? 1 : -1;
  const size = p.positionSize ?? p.stake ?? 0;
  const entry = p.entryPrice || exit || 1;
  const raw = size * (dir * (exit - entry)) / entry;
  const returned = Math.max(0, round2((p.stake || 0) + raw));
  return { returned, profit: round2(returned - (p.stake || 0)) };
}

export function durationResult(p: Pick<Position, 'vector' | 'stake' | 'entryPrice'>, exit: number) {
  if (!p || exit === undefined || exit === null || isNaN(exit) || !Number.isFinite(exit)) return { returned: 0, profit: 0, win: false };
  const win = p.vector === 'BUY' ? exit > p.entryPrice : exit < p.entryPrice;
  const returned = win ? round2((p.stake || 0) * (1 + DURATION_PAYOUT_RATE)) : 0;
  return { returned, profit: round2(returned - (p.stake || 0)), win };
}

export interface TicketParams {
  symbol: string;
  side: 'BUY' | 'SELL';
  mode: 'SPOT' | 'DURATION';
  orderType?: 'MARKET' | 'LIMIT' | 'STOP';
  amount: number;
  entryPrice: number;
  limitPrice?: number;
  sl?: number;
  tp?: number;
  leverage?: number;
  positionSize?: number;
  duration?: string;
  automationId?: string;
  strategyId?: string;
  signal?: 'BUY' | 'SELL';
  signalPrice?: number;
}

/** Open a market trade or save a pending order. Balance deduction and position creation are atomic. */
export async function placeTrade(db: Firestore | null, uid: string | undefined, mode: AccountMode, p: TicketParams): Promise<TradeResult> {
  if (!db || !uid) return { ok: false, error: 'Please sign in again to trade.' };
  if (mode === 'REAL') return { ok: false, error: 'REDIRECT_TO_LIVE' };
  const instrument = AVAILABLE_INSTRUMENTS.find(item => item.symbol === p.symbol);
  if (!instrument || instrument.executionEnabled === false) return { ok: false, error: 'This instrument is reference-only and is not enabled for practice or live execution.' };
  
  if (!Number.isFinite(p.amount) || p.amount <= 0) return { ok: false, error: 'Enter an amount to trade.' };
  if (!Number.isFinite(p.entryPrice) || p.entryPrice <= 0) return { ok: false, error: 'Waiting for the live price. Try again in a moment.' };

  const pending = p.mode === 'SPOT' && !!p.orderType && p.orderType !== 'MARKET';
  const now = Date.now();
  const id = newId();
  const userRef = doc(db, 'users', uid);
  const positionRef = doc(db, `users/${uid}/positions/${id}`);

  const data = clean<Position>({
    id, instrument: p.symbol, vector: p.side, stake: p.amount, entryPrice: p.entryPrice,
    status: pending ? 'Pending' : 'Open', isDemo: true, timestamp: now, openedAt: now,
    kind: p.mode === 'DURATION' ? 'DURATION' : 'SPOT',
    orderType: p.mode === 'SPOT' ? (p.orderType || 'MARKET') : 'MARKET',
    limitPrice: p.limitPrice, sl: p.sl, tp: p.tp,
    leverage: p.leverage, positionSize: p.positionSize, 
    automationId: p.automationId, strategyId: p.strategyId,
    signal: p.signal, signalPrice: p.signalPrice,
    duration: p.mode === 'DURATION' ? p.duration : undefined,
    expiresAt: p.mode === 'DURATION' ? now + parseDurationMs(p.duration) : undefined,
    algorithmAudit: [{ event: 'ORDER_PLACED', timestamp: now, source: 'CLIENT_SDK' }],
    pricing: { mode: 'DEMO_PRACTICE' }
  });

  try {
    const committedBalance = await runTransaction(db, async tx => {
      const [accountSnap, controlsSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(doc(db, 'settings', 'market_controls')),
      ]);
      if (!accountSnap.exists()) throw new Error('ACCOUNT_NOT_FOUND');
      
      const controls = controlsSnap.exists() ? controlsSnap.data() : {};
      if (controls.globalHalt === true || controls.maintenanceMode === true) {
        throw new Error('Platform operations are temporarily paused.');
      }
      if (controls.instrumentStatuses?.[p.symbol] === 'Closed') {
        throw new Error('This market is currently closed.');
      }

      const account = accountSnap.data();
      const balance = Number.isFinite(Number(account.demoBalance)) ? Number(account.demoBalance) : 10000;
      if (!pending && p.amount > balance) throw new Error('Your practice balance is too low for this amount.');
      
      const nextBalance = pending ? balance : round2(balance - p.amount);
      tx.set(positionRef, data);
      if (!pending) tx.update(userRef, { demoBalance: nextBalance, demoBalanceUpdatedAt: now });
      return nextBalance;
    });

    if (!pending) setPracticeBalance(committedBalance, uid);
    return { ok: true, id };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Execution failed';
    return { ok: false, error: message };
  }
}

const closing = new Set<string>();

/** Close an open practice trade. Balance credit and position state are committed atomically. */
export async function closeTrade(db: Firestore | null, uid: string | undefined, pos: Position, exitPrice: number, reason: string): Promise<TradeResult> {
  if (!db || !uid) return { ok: false, error: 'Please sign in again.' };
  if (pos && !pos.isDemo) return { ok: false, error: 'REDIRECT_TO_LIVE' };

  if (!Number.isFinite(exitPrice) || exitPrice <= 0) return { ok: false, error: 'A valid closing price is required.' };
  if (closing.has(pos.id)) return { ok: false, error: 'This trade is already being closed.' };
  
  closing.add(pos.id);
  try {
    const userRef = doc(db, `users/${uid}`);
    const positionRef = doc(db, `users/${uid}/positions/${pos.id}`);
    const result = await runTransaction(db, async tx => {
      const [positionSnap, userSnap] = await Promise.all([tx.get(positionRef), tx.get(userRef)]);
      if (!positionSnap.exists() || !userSnap.exists()) throw new Error('TRADE_NOT_FOUND');
      
      const current = positionSnap.data() as Position;
      if (current.status !== 'Open') throw new Error('TRADE_ALREADY_FINAL');
      
      const payout = current.kind === 'DURATION' ? durationResult(current, exitPrice) : spotResult(current, exitPrice);
      const account = userSnap.data();
      const balance = Number.isFinite(Number(account.demoBalance)) ? Number(account.demoBalance) : 10000;
      const nextBalance = round2(balance + payout.returned);
      
      tx.update(positionRef, {
        status: 'Closed', exitPrice, profit: payout.profit, closedAt: Date.now(), closeReason: reason,
      });
      tx.update(userRef, { demoBalance: nextBalance, demoBalanceUpdatedAt: Date.now() });
      return { balance: nextBalance };
    });

    setPracticeBalance(result.balance, uid);
    return { ok: true, id: pos.id };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Close failed';
    return { ok: false, error: message === 'TRADE_ALREADY_FINAL' ? 'This trade is already closed.' : 'We could not close this trade.' };
  } finally {
    closing.delete(pos.id);
  }
}

export async function voidTrade(db: Firestore | null, uid: string | undefined, pos: Position): Promise<TradeResult> {
  if (!db || !uid || !pos || pos.status !== 'Open' || closing.has(pos.id)) return { ok: false, error: 'Nothing to void.' };
  closing.add(pos.id);
  try {
    const userRef = doc(db, `users/${uid}`);
    const positionRef = doc(db, `users/${uid}/positions/${pos.id}`);
    const balance = await runTransaction(db, async tx => {
      const [positionSnap, userSnap] = await Promise.all([tx.get(positionRef), tx.get(userRef)]);
      if (!positionSnap.exists() || !userSnap.exists()) throw new Error('TRADE_NOT_FOUND');
      const current = positionSnap.data() as Position;
      if (current.status !== 'Open') throw new Error('TRADE_ALREADY_FINAL');
      const account = userSnap.data();
      const currentBalance = Number.isFinite(Number(account.demoBalance)) ? Number(account.demoBalance) : 10000;
      const nextBalance = round2(currentBalance + Number(current.stake || 0));
      tx.update(positionRef, {
        status: 'Closed', exitPrice: current.entryPrice, profit: 0, closedAt: Date.now(),
        closeReason: 'Cancelled (System timeout)',
      });
      tx.update(userRef, { demoBalance: nextBalance, demoBalanceUpdatedAt: Date.now() });
      return nextBalance;
    });
    setPracticeBalance(balance, uid);
    return { ok: true, id: pos.id };
  } catch {
    return { ok: false, error: 'Could not cancel this trade.' };
  } finally {
    closing.delete(pos.id);
  }
}

export async function fillOrder(db: Firestore | null, uid: string | undefined, pos: Position, fillPrice: number): Promise<TradeResult> {
  if (!db || !uid || !pos || !Number.isFinite(fillPrice) || fillPrice <= 0 || closing.has(pos.id)) return { ok: false, error: 'Nothing to fill.' };
  closing.add(pos.id);
  try {
    const userRef = doc(db, `users/${uid}`);
    const positionRef = doc(db, `users/${uid}/positions/${pos.id}`);
    const result = await runTransaction(db, async tx => {
      const [positionSnap, userSnap] = await Promise.all([tx.get(positionRef), tx.get(userRef)]);
      if (!positionSnap.exists() || !userSnap.exists()) throw new Error('ORDER_NOT_FOUND');
      const current = positionSnap.data() as Position;
      if (current.status !== 'Pending') throw new Error('ORDER_NOT_PENDING');
      const account = userSnap.data();
      const balance = Number.isFinite(Number(account.demoBalance)) ? Number(account.demoBalance) : 10000;
      if (Number(current.stake) > balance) {
        tx.update(positionRef, {
          status: 'Closed', profit: 0, exitPrice: fillPrice, closedAt: Date.now(),
          closeReason: 'Cancelled (Insufficient balance)',
        });
        return { filled: false, balance };
      }
      const nextBalance = round2(balance - Number(current.stake));
      tx.update(positionRef, { status: 'Open', entryPrice: fillPrice, filledAt: Date.now(), openedAt: Date.now() });
      tx.update(userRef, { demoBalance: nextBalance, demoBalanceUpdatedAt: Date.now() });
      return { filled: true, balance: nextBalance };
    });
    if (result.filled) setPracticeBalance(result.balance, uid);
    return result.filled ? { ok: true, id: pos.id } : { ok: false, error: 'Not enough balance to fill the order.' };
  } catch {
    return { ok: false, error: 'Could not fill the order.' };
  } finally {
    closing.delete(pos.id);
  }
}

export async function cancelOrder(db: Firestore | null, uid: string | undefined, pos: Position): Promise<TradeResult> {
  if (!db || !uid || !pos) return { ok: false, error: 'Nothing to cancel.' };
  try {
    const positionRef = doc(db, `users/${uid}/positions/${pos.id}`);
    await runTransaction(db, async tx => {
      const snap = await tx.get(positionRef);
      if (!snap.exists() || snap.data().status !== 'Pending') throw new Error('ORDER_NOT_PENDING');
      tx.delete(positionRef);
    });
    return { ok: true, id: pos.id };
  } catch {
    return { ok: false, error: 'Could not cancel the order.' };
  }
}

export function orderTriggered(p: Pick<Position, 'vector' | 'orderType' | 'limitPrice' | 'entryPrice'>, price: number): boolean {
  if (!p || price === undefined || price === null || isNaN(price)) return false;
  const level = p.limitPrice ?? p.entryPrice;
  if (p.orderType === 'LIMIT') return p.vector === 'BUY' ? price <= level : price >= level;
  if (p.orderType === 'STOP') return p.vector === 'BUY' ? price >= level : price <= level;
  return false;
}

export function exitTriggered(p: Pick<Position, 'vector' | 'sl' | 'tp'>, price: number): { level: number; reason: string } | null {
  if (!p || price === undefined || price === null || isNaN(price)) return null;
  const buy = p.vector === 'BUY';
  if (p.sl && (buy ? price <= p.sl : price >= p.sl)) return { level: p.sl, reason: 'Stop loss reached' };
  if (p.tp && (buy ? price >= p.tp : price <= p.tp)) return { level: p.tp, reason: 'Take profit reached' };
  return null;
}

export function toPositionRows(open: Position[], priceOf: (symbol: string) => number | undefined) {
  if (!open) return [];
  return open.map(p => {
    const price = priceOf(p.instrument);
    let floating = 0;
    if (price !== undefined && price !== null && !isNaN(price)) {
      floating = p.kind === 'DURATION' ? durationResult(p, price).profit : spotResult(p, price).profit;
    }
    const left = p.expiresAt ? Math.max(0, Math.round((p.expiresAt - Date.now()) / 1000)) : undefined;
    return {
      ...p,
      currentPrice: price ?? p.entryPrice,
      floating,
      payout: p.kind === 'DURATION' ? round2((p.stake || 0) * (1 + DURATION_PAYOUT_RATE)) : undefined,
      remaining: left === undefined ? undefined : left >= 90 ? `${Math.ceil(left / 60)} min` : `${left}s`,
    };
  });
}

export function toHistoryRows(closed: Position[]) {
  if (!closed) return [];
  return closed.map(p => ({ ...p, pnl: p.profit ?? 0, timestamp: p.closedAt ?? p.timestamp }));
}
