'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser, useDoc, useFirestore } from '@/firebase';
import { adoptRemoteBalance, getPracticeBalance, setPracticeBalance } from './demo-wallet';

export type AccountMode = 'REAL' | 'DEMO';
export const MODE_KEY = 'varban_account_mode';
const seeded = new Set<string>();

/**
 * The one place that knows which account (real or demo) is active and what its balance is.
 * Treating the Firestore profile as the primary source of truth ensures that balance 
 * deductions from trades reflect instantly across the entire application.
 */
export function useAccountMode() {
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile, loading: profileLoading, error: profileError } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const [mode, setModeState] = useState<AccountMode>('REAL');
  const [localDemoBalance, setLocalDemoBalance] = useState<number>(getPracticeBalance());

  useEffect(() => {
    const read = () => {
      try {
        const m = localStorage.getItem(MODE_KEY);
        if (m === 'REAL' || m === 'DEMO') setModeState(m);
      } catch {}
      setLocalDemoBalance(getPracticeBalance());
    };
    read();
    window.addEventListener('varban_account_mode_changed', read);
    window.addEventListener('varban_balance_update', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('varban_account_mode_changed', read);
      window.removeEventListener('varban_balance_update', read);
      window.removeEventListener('storage', read);
    };
  }, []);

  // Synchronize the local practice wallet with the account document.
  useEffect(() => {
    if (!user || !profile) return;
    if (typeof profile.demoBalance === 'number') {
      adoptRemoteBalance(profile.demoBalance);
    } else if (!seeded.has(user.uid)) {
      // Initialize remote demo balance if it doesn't exist yet.
      seeded.add(user.uid);
      setPracticeBalance(getPracticeBalance(), user.uid);
    }
  }, [user, profile]);

  const setMode = useCallback((m: AccountMode) => {
    setModeState(m);
    try { localStorage.setItem(MODE_KEY, m); } catch {}
    window.dispatchEvent(new Event('varban_account_mode_changed'));
  }, []);

  const isDemo = mode === 'DEMO';
  const currency = String(profile?.currency || 'USD').trim().toUpperCase() || 'USD';
  
  // Balance Resolve: Prefer real-time profile data for both modes to ensure deductions are visible immediately.
  const realBalance = Number(profile?.balance) || 0;
  const docDemoBalance = typeof profile?.demoBalance === 'number' ? profile.demoBalance : localDemoBalance;
  const currentBalance = isDemo ? docDemoBalance : realBalance;

  return {
    user,
    db,
    profile,
    profileLoading,
    profileError,
    currency,
    mode,
    isDemo,
    setMode,
    demoBalance: docDemoBalance,
    realBalance,
    balance: currentBalance,
    equity: isDemo ? docDemoBalance : (Number(profile?.equity) || realBalance),
  };
}
