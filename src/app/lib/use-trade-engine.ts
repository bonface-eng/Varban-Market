'use client';

import { useEffect, useRef, useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { fetchLivePrice, isFreshQuote } from './market-service';
import {
  Position, closeTrade, fillOrder, voidTrade, orderTriggered, exitTriggered, LATE_SETTLE_LIMIT_MS,
} from './trades';

export type TradeMonitorStatus = 'idle' | 'checking' | 'monitoring' | 'stale' | 'unavailable' | 'backgrounded';

export function useTradeEngine(db: Firestore | null, uid: string | undefined, open: Position[], pending: Position[]) {
  const openRef = useRef(open);
  const pendingRef = useRef(pending);
  const lastGoodAt = useRef<Record<string, number>>({});
  const failures = useRef<Record<string, number>>({});
  const retryAt = useRef<Record<string, number>>({});
  const inFlight = useRef(false);
  const [status, setStatus] = useState<TradeMonitorStatus>('idle');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [unhealthySymbols, setUnhealthySymbols] = useState<string[]>([]);
  openRef.current = open;
  pendingRef.current = pending;

  // Real positions are managed by the server (venue-side stop loss); this monitor only settles practice trades.
  const watched = (open.filter(p => p.kind !== 'DERIVED' && p.isDemo !== false).length + pending.filter(p => p.isDemo !== false).length) > 0;

  useEffect(() => {
    if (!db || !uid || !watched) {
      setStatus('idle');
      setLastUpdatedAt(null);
      setUnhealthySymbols([]);
      return;
    }
    let stopped = false;

    const tick = async () => {
      if (stopped || inFlight.current) return;
      inFlight.current = true;
      try {
        const currentOpen = openRef.current.filter(p => p.kind !== 'DERIVED' && p.isDemo !== false);
        const currentPending = pendingRef.current.filter(p => p.isDemo !== false);
        const symbols = Array.from(new Set([...currentOpen, ...currentPending].map(p => p.instrument)));
        if (!symbols.length) { setStatus('idle'); return; }
        const now = Date.now();
        const prices: Record<string, number> = {};
        await Promise.all(symbols.map(async symbol => {
          if (now < (retryAt.current[symbol] || 0)) return;
          try {
            const quote = await fetchLivePrice(symbol);
            const fresh = isFreshQuote(quote, 30_000, Date.now());
            if (fresh) {
              prices[symbol] = quote.price;
              lastGoodAt.current[symbol] = now;
              failures.current[symbol] = 0;
              retryAt.current[symbol] = 0;
            } else {
              throw new Error('Quote is unavailable or older than 30 seconds.');
            }
          } catch {
            const count = (failures.current[symbol] || 0) + 1;
            failures.current[symbol] = count;
            retryAt.current[symbol] = now + Math.min(30_000, 3_000 * (2 ** Math.min(count - 1, 4)));
          }
        }));
        if (stopped) return;

        const unhealthy = symbols.filter(symbol => !prices[symbol]);
        setUnhealthySymbols(unhealthy);
        if (unhealthy.length === symbols.length) setStatus(symbols.every(symbol => now - (lastGoodAt.current[symbol] || 0) > 30_000) ? 'unavailable' : 'stale');
        else if (unhealthy.length) setStatus('stale');
        else if (document.hidden) setStatus('backgrounded');
        else setStatus('monitoring');
        if (Object.keys(prices).length) setLastUpdatedAt(now);

        for (const order of currentPending) {
          const price = prices[order.instrument];
          if (price && orderTriggered(order, price)) await fillOrder(db, uid, order, order.limitPrice ?? price);
        }
        for (const position of currentOpen) {
          const price = prices[position.instrument];
          if (position.kind === 'DURATION') {
            const end = position.expiresAt ?? 0;
            if (Date.now() < end) continue;
            if (Date.now() - end > LATE_SETTLE_LIMIT_MS) await voidTrade(db, uid, position);
            else if (price) await closeTrade(db, uid, position, price, 'Time ended');
          } else if (price) {
            const hit = exitTriggered(position, price);
            if (hit) await closeTrade(db, uid, position, hit.level, hit.reason);
          }
        }
      } finally {
        inFlight.current = false;
      }
    };

    setStatus('checking');
    void tick();
    const id = setInterval(() => { void tick(); }, 3000);
    const onVisible = () => {
      if (document.hidden) setStatus('backgrounded');
      else { setStatus('checking'); void tick(); }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [db, uid, watched]);

  return { status, lastUpdatedAt, unhealthySymbols };
}
