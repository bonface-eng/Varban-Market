'use client';

import { useMemo } from 'react';
import { collection } from 'firebase/firestore';
import { useUser, useFirestore, useCollection } from '@/firebase';
import type { AccountMode } from './use-account-mode';
import type { Position } from './trades';
import { normalizePositionRecord } from './position-normalization';

/**
 * Reads the complete user positions collection and normalizes old/new trade
 * schemas in memory. No status/timestamp filters are applied in Firestore:
 * legacy records without timestamp or with differently-cased status values
 * must remain visible in history.
 */
export function usePositions(mode: AccountMode) {
  const { user } = useUser();
  const db = useFirestore();
  const q = useMemo(() => (db && user ? collection(db, `users/${user.uid}/positions`) : null), [db, user]);
  const { data, loading, error } = useCollection<Position>(q);

  return useMemo(() => {
    const wantDemo = mode === 'DEMO';
    const all = (data || [])
      .map(record => normalizePositionRecord(record as unknown as Record<string, any>))
      .filter((record): record is NonNullable<typeof record> => Boolean(record))
      .filter(record => record.isDemo === wantDemo)
      .sort((a, b) => {
        const aTime = Number(a.timestamp || a.openedAt || a.closedAt || 0);
        const bTime = Number(b.timestamp || b.openedAt || b.closedAt || 0);
        return bTime - aTime;
      }) as Position[];
    return {
      loading,
      error,
      all,
      open: all.filter(p => p.status === 'Open'),
      pending: all.filter(p => p.status === 'Pending'),
      closed: all.filter(p => p.status === 'Closed'),
    };
  }, [data, mode, loading, error]);
}
