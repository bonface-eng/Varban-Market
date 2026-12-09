'use client';

import { useCallback, useEffect, useState } from 'react';
import { useUser, useDoc, useFirestore } from '@/firebase';
import { adoptRemoteBalance, setPracticeBalance } from './demo-wallet';
import { authFetch } from './auth-fetch';

export type AccountMode = 'REAL' | 'DEMO';
export const MODE_KEY = 'varban_account_mode';
const provisionedUsers = new Set<string>();

/**
 * Resolves the active trading account context (REAL or DEMO) and its persisted balance.
 * Demo funds are provisioned server-side (Supabase & Firestore) on signup or first load,
 * never fabricated client-side and never applied to live balances.
 */
export function useAccountMode() {
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile, loading: profileLoading, error: firestoreError } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const [mode, setModeState] = useState<AccountMode>('REAL');
  const [serverDemoBalance, setServerDemoBalance] = useState<number | null>(null);
  const [serverDemoBalanceUser, setServerDemoBalanceUser] = useState<string | null>(null);
  const [demoAccountNumber, setDemoAccountNumber] = useState<string>('');
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  useEffect(() => {
    const readMode = () => {
      try {
        const m = localStorage.getItem(MODE_KEY);
        if (m === 'REAL' || m === 'DEMO') setModeState(m);
      } catch {}
    };
    readMode();
    window.addEventListener('varban_account_mode_changed', readMode);
    window.addEventListener('storage', readMode);
    return () => {
      window.removeEventListener('varban_account_mode_changed', readMode);
      window.removeEventListener('storage', readMode);
    };
  }, []);

  // Ensure the authenticated user has an idempotently provisioned virtual demo account in backend storage.
  useEffect(() => {
    if (!user?.uid) {
      setServerDemoBalance(null);
      setServerDemoBalanceUser(null);
      setDemoAccountNumber('');
      setDemoError(null);
      return;
    }

    if (serverDemoBalanceUser !== user.uid) {
      setServerDemoBalance(null);
      setServerDemoBalanceUser(null);
      setDemoAccountNumber('');
    }

    if (typeof profile?.demoBalance === 'number' && Number.isFinite(profile.demoBalance)) {
      adoptRemoteBalance(profile.demoBalance);
      setServerDemoBalance(profile.demoBalance);
      setServerDemoBalanceUser(user.uid);
      if (profile.demoAccountNumber) setDemoAccountNumber(String(profile.demoAccountNumber));
      setDemoError(null);
      if (provisionedUsers.has(user.uid)) return;
    }

    if (provisionedUsers.has(user.uid) && serverDemoBalanceUser === user.uid && serverDemoBalance !== null) return;

    let active = true;
    setDemoLoading(true);
    setDemoError(null);

    void authFetch(user, '/api/account/demo')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Demo account unavailable.');
        if (!active) return;
        provisionedUsers.add(user.uid);
        const bal = Number(data.demoBalance);
        if (Number.isFinite(bal)) {
          setServerDemoBalance(bal);
          setServerDemoBalanceUser(user.uid);
          setPracticeBalance(bal);
        }
        if (data.demoAccountNumber) {
          setDemoAccountNumber(String(data.demoAccountNumber));
        }
      })
      .catch((err) => {
        if (!active) return;
        if (typeof profile?.demoBalance !== 'number' && serverDemoBalanceUser !== user.uid) {
          setDemoError(err instanceof Error ? err.message : 'Unable to load demo account balance.');
        }
      })
      .finally(() => {
        if (active) setDemoLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.uid, profile?.demoBalance, profile?.demoAccountNumber, serverDemoBalanceUser]);

  const setMode = useCallback((m: AccountMode) => {
    setModeState(m);
    try { localStorage.setItem(MODE_KEY, m); } catch {}
    window.dispatchEvent(new Event('varban_account_mode_changed'));
  }, []);

  const isDemo = mode === 'DEMO';
  const currency = String(profile?.currency || 'USD').trim().toUpperCase() || 'USD';

  const realBalance = Number(profile?.balance) || 0;
  const resolvedDemoBalance =
    typeof profile?.demoBalance === 'number' && Number.isFinite(profile.demoBalance)
      ? profile.demoBalance
      : serverDemoBalanceUser === user?.uid ? serverDemoBalance ?? 0 : 0;

  const currentBalance = isDemo ? resolvedDemoBalance : realBalance;
  // The Supabase-backed demo account endpoint can succeed even when the legacy
  // Firestore profile read is denied. Only surface that Firestore failure when
  // no authoritative demo balance was resolved from either source.
  const hasDemoBalance = typeof profile?.demoBalance === 'number' && Number.isFinite(profile.demoBalance)
    || serverDemoBalanceUser === user?.uid && serverDemoBalance !== null;
  const activeError = isDemo ? (demoError || (!hasDemoBalance ? firestoreError : null)) : firestoreError;

  return {
    user,
    db,
    profile,
    profileLoading: profileLoading || (isDemo && demoLoading && typeof profile?.demoBalance !== 'number' && serverDemoBalance === null),
    profileError: activeError,
    currency,
    mode,
    isDemo,
    setMode,
    demoAccountNumber: demoAccountNumber || String(profile?.demoAccountNumber || ''),
    demoBalance: resolvedDemoBalance,
    realBalance,
    balance: currentBalance,
    equity: isDemo ? resolvedDemoBalance : (Number(profile?.equity) || realBalance),
  };
}
