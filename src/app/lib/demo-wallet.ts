'use client';

/**
 * @fileOverview Practice Wallet.
 * ONE demo balance for the whole app. It is cached in the browser for speed and saved to
 * `users/{uid}.demoBalance` so it follows the user to another device and survives cleared data.
 */

import { authFetch } from './auth-fetch';

export const PRACTICE_KEY = 'varban_practice_balance';
export const PRACTICE_INITIAL = 10000;

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
let inflight = 0;

export function getPracticeBalance(): number {
  if (typeof window === 'undefined') return PRACTICE_INITIAL;
  try {
    const v = parseFloat(localStorage.getItem(PRACTICE_KEY) || '');
    return Number.isFinite(v) ? v : PRACTICE_INITIAL;
  } catch { return PRACTICE_INITIAL; }
}

function writeLocal(value: number) {
  try { localStorage.setItem(PRACTICE_KEY, String(value)); } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('varban_balance_update'));
  }
}

/** Cache the latest persisted balance in browser storage and broadcast to listeners. */
export function setPracticeBalance(value: number, _uid?: string): number {
  const next = Math.max(0, round2(value));
  writeLocal(next);
  return next;
}

export function updatePracticeBalance(delta: number, uid?: string): number {
  return setPracticeBalance(getPracticeBalance() + delta, uid);
}

/** Reset the persisted demo account via the authenticated backend API. */
export async function resetPracticeBalance(user?: any): Promise<number | null> {
  if (!user) return null;
  inflight++;
  try {
    const res = await authFetch(user, '/api/account/demo', {
      method: 'POST',
      body: JSON.stringify({ action: 'reset' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not reset demo balance.');
    const next = round2(Number(data.demoBalance));
    if (Number.isFinite(next)) writeLocal(next);
    return next;
  } finally {
    inflight--;
  }
}

/** Take the saved value from the account, unless one of our own writes is still on its way. */
export function adoptRemoteBalance(value: number) {
  if (inflight > 0 || !Number.isFinite(value)) return;
  if (Math.abs(getPracticeBalance() - value) < 0.005) return;
  writeLocal(round2(value));
}