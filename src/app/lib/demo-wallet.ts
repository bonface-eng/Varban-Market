'use client';

/**
 * @fileOverview Practice Wallet.
 * ONE demo balance for the whole app. It is cached in the browser for speed and saved to
 * `users/{uid}.demoBalance` so it follows the user to another device and survives cleared data.
 */

import { doc, setDoc } from 'firebase/firestore';
import { initializeFirebase } from '@/firebase';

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
  window.dispatchEvent(new Event('varban_balance_update'));
}

async function persist(uid: string, value: number) {
  inflight++;
  try {
    const { db } = initializeFirebase();
    // Use setDoc with merge: true to ensure the field is created even if it doesn't exist.
    await setDoc(doc(db, 'users', uid), { 
      demoBalance: value,
      demoBalanceUpdatedAt: Date.now()
    }, { merge: true });
  } catch (e) {
    console.warn('Practice balance could not be saved to your account:', e);
  } finally {
    inflight--;
  }
}

/** Set the balance. Pass the user's uid so it is saved to their account too. */
export function setPracticeBalance(value: number, uid?: string): number {
  const next = Math.max(0, round2(value));
  writeLocal(next);
  if (uid) void persist(uid, next);
  return next;
}

export function updatePracticeBalance(delta: number, uid?: string): number {
  return setPracticeBalance(getPracticeBalance() + delta, uid);
}

export function resetPracticeBalance(uid?: string) {
  setPracticeBalance(PRACTICE_INITIAL, uid);
}

/** Take the saved value from the account, unless one of our own writes is still on its way. */
export function adoptRemoteBalance(value: number) {
  if (inflight > 0 || !Number.isFinite(value)) return;
  if (Math.abs(getPracticeBalance() - value) < 0.005) return;
  writeLocal(round2(value));
}