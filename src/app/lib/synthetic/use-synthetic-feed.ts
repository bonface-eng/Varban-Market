'use client';

import { useState, useEffect, useRef } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';

export interface Tick {
  tick: number;
  price: number;
  time: number;
}
export type SyntheticFeedStatus = 'connecting' | 'connected' | 'stale' | 'unavailable';

// Shared in-memory guards prevent duplicate components from archiving the same chunk.
const archivedChunks = new Set<string>();
const archivingChunks = new Set<string>();
const settlementWakeups = new Map<string, number>();

/**
 * Synthetic ticks are transient browser data. Durable backtest history is
 * archived once per complete 100-tick chunk, rather than once per poll/tick.
 */
export function useSyntheticFeed(symbol: string, tickMs: number = 1000, source: 'SYNTHETIC' | 'DERIV' = 'SYNTHETIC') {
  const { user } = useUser();
  const db = useFirestore();
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [lastTick, setLastTick] = useState<Tick | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedStatus, setFeedStatus] = useState<SyntheticFeedStatus>('connecting');
  const nextTickToFetch = useRef<number>(0);
  const lastTickTime = useRef<number>(0);

  useEffect(() => {
    if (!user || !symbol) {
      setLoading(false);
      setFeedStatus('unavailable');
      setTicks([]);
      setLastTick(null);
      return;
    }

    let active = true;
    let polling = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = Math.max(500, tickMs);
    let serverTickMs = tickMs;
    const archiveBuffer = new Map<number, Tick[]>();
    setLoading(true);
    setFeedStatus('connecting');
    setTicks([]);
    setLastTick(null);
    lastTickTime.current = 0;
    nextTickToFetch.current = Math.max(0, Math.floor(Date.now() / tickMs) - 99);

    const archiveCompletedChunks = (uid: string, received: Tick[]) => {
      if (!db || !uid) return;
      for (const tick of received) {
        const bucket = Math.floor(tick.tick / 100);
        const batch = archiveBuffer.get(bucket) || [];
        if (!batch.some(item => item.tick === tick.tick)) batch.push(tick);
        archiveBuffer.set(bucket, batch);
      }
      for (const [bucket, batch] of archiveBuffer) {
        const ordered = batch.slice().sort((a, b) => a.tick - b.tick);
        if (ordered.length !== 100 || ordered[0].tick !== bucket * 100 || ordered[99].tick !== (bucket + 1) * 100 - 1) continue;
        const key = uid + ':' + symbol + ':' + bucket;
        if (archivedChunks.has(key) || archivingChunks.has(key)) continue;
        archivingChunks.add(key);
        void setDoc(doc(db, `users/${uid}/bots/derived_data_${encodeURIComponent(symbol)}_${bucket}`), {
          recordType: 'derived_tick_chunk',
          marketType: 'derived',
          symbol,
          tickStart: bucket * 100,
          tickEnd: (bucket + 1) * 100 - 1,
          ticks: ordered.map(item => ({ tick: item.tick, price: item.price, time: item.time })),
          updatedAt: Date.now(),
        }, { merge: true }).then(() => {
          archivedChunks.add(key);
          archiveBuffer.delete(bucket);
        }).catch(error => {
          console.warn('[Derived data archive] Could not save completed tick chunk:', error);
        }).finally(() => archivingChunks.delete(key));
      }
      // Keep only the current and immediately previous incomplete bucket in memory.
      for (const bucket of archiveBuffer.keys()) {
        if (bucket < Math.floor(Date.now() / serverTickMs / 100) - 1) archiveBuffer.delete(bucket);
      }
    };

    if (source === "DERIV") {
      let sequence = 0;
      let socket: WebSocket | null = null;
      let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
      let subscriptionId: string | null = null;
      const wakeSettlementWorker = async () => {
        const key = user.uid + ":" + symbol;
        const lastWake = settlementWakeups.get(key) || 0;
        if (Date.now() - lastWake < 4_000) return;
        settlementWakeups.set(key, Date.now());
        try {
          const token = await user.getIdToken();
          await fetch("/api/derived/live/ticks?symbol=" + encodeURIComponent(symbol) + "&count=2", {
            headers: { Authorization: "Bearer " + token }, cache: "no-store",
          });
        } catch {
          // The independent minute cron remains the fallback if the browser is offline.
        }
      };
      const settlementWakeTimer = setInterval(() => { void wakeSettlementWorker(); }, 5_000);
      const connect = () => {
        if (!active) return;
        try {
          socket = new WebSocket("wss://api.derivws.com/trading/v1/options/ws/public");
          socket.onopen = () => {
            if (!active || !socket) return;
            socket.send(JSON.stringify({ ticks: symbol, subscribe: 1, req_id: Date.now() % 1_000_000 }));
          };
          socket.onmessage = event => {
            if (!active) return;
            let message: any;
            try { message = JSON.parse(String(event.data)); } catch { return; }
            if (message.error) {
              setFeedStatus("stale");
              return;
            }
            if (message.msg_type !== "tick" || !message.tick) return;
            const quote = Number(message.tick.quote);
            const epoch = Number(message.tick.epoch);
            if (!Number.isFinite(quote) || quote <= 0 || !Number.isFinite(epoch) || epoch <= 0) return;
            if (message.tick.symbol && message.tick.symbol !== symbol) return;
            if (message.subscription?.id) subscriptionId = String(message.subscription.id);
            const tick: Tick = { tick: ++sequence, price: quote, time: epoch * 1000 };
            setTicks(previous => [...previous, tick].slice(-300));
            setLastTick(tick);
            lastTickTime.current = tick.time;
            setFeedStatus(Date.now() - tick.time <= 5_000 ? "connected" : "stale");
            setLoading(false);
          };
          socket.onerror = () => {
            if (active) setFeedStatus("stale");
          };
          socket.onclose = () => {
            if (!active) return;
            setFeedStatus("stale");
            reconnectTimer = setTimeout(connect, 1_500);
          };
        } catch {
          if (active) {
            setFeedStatus("stale");
            reconnectTimer = setTimeout(connect, 2_000);
          }
        }
      };
      connect();
      void wakeSettlementWorker();
      return () => {
        active = false;
        clearInterval(settlementWakeTimer);
        if (reconnectTimer) clearTimeout(reconnectTimer);
        try {
          if (socket?.readyState === WebSocket.OPEN && subscriptionId) {
            socket.send(JSON.stringify({ forget: subscriptionId }));
          }
          socket?.close();
        } catch { /* socket already closed */ }
      };
    }

    const poll = async () => {
      if (!user || !active || polling) return;
      polling = true;
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/synthetic/ticks?symbol=' + encodeURIComponent(symbol) +
          '&from=' + nextTickToFetch.current + '&count=100', {
          headers: { Authorization: 'Bearer ' + token },
          cache: 'no-store',
        });
        if (!res.ok) {
          if (active) setFeedStatus(res.status === 401 || res.status === 403 ? 'unavailable' : 'stale');
          retryDelay = Math.min(Math.max(1000, retryDelay * 2), 8000);
          return;
        }
        const data = await res.json();
        if (!Array.isArray(data.ticks) || data.symbol !== symbol) {
          if (active) setFeedStatus('stale');
          retryDelay = Math.min(Math.max(1000, retryDelay * 2), 8000);
          return;
        }
        if (Number.isFinite(data.market?.tickMs) && data.market.tickMs > 0) serverTickMs = data.market.tickMs;
        if (data.ticks.length > 0) {
          if (!active) return;
          const valid = data.ticks.filter((tick: any) => Number.isSafeInteger(tick.tick) &&
            Number.isFinite(tick.price) && tick.price > 0 && Number.isFinite(tick.time));
          if (!valid.length) { setFeedStatus('stale'); return; }
          setTicks(previous => {
            const combined = [...previous, ...valid];
            const unique = Array.from(new Map(combined.map(tick => [tick.tick, tick])).values());
            unique.sort((a, b) => a.tick - b.tick);
            return unique.slice(-300);
          });
          valid.sort((a: Tick, b: Tick) => a.tick - b.tick);
          const latest = valid[valid.length - 1] as Tick;
          setLastTick(latest);
          lastTickTime.current = latest.time;
          nextTickToFetch.current = latest.tick + 1;
          if (source === 'SYNTHETIC') archiveCompletedChunks(user.uid, valid);
          setFeedStatus(Date.now() - latest.time <= serverTickMs * 5 ? 'connected' : 'stale');
          retryDelay = Math.max(500, Math.min(tickMs, serverTickMs));
        } else if (active) {
          const currentTick = Number(data.currentTick);
          if (Number.isSafeInteger(currentTick) && nextTickToFetch.current > currentTick) nextTickToFetch.current = Math.max(0, currentTick - 10);
          if (Date.now() - lastTickTime.current > serverTickMs * 5) setFeedStatus('stale');
          retryDelay = Math.min(Math.max(1000, retryDelay * 1.5), 4000);
        }
      } catch {
        if (active) setFeedStatus('stale');
        retryDelay = Math.min(Math.max(1000, retryDelay * 2), 8000);
      } finally {
        polling = false;
        if (active) {
          setLoading(false);
          timer = setTimeout(() => { void poll(); }, retryDelay);
        }
      }
    };

    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [user, db, symbol, tickMs, source]);

  const isFresh = Boolean(feedStatus === 'connected' && lastTick && Date.now() - lastTick.time <= (source === 'DERIV' ? 5_000 : tickMs * 5));
  return { ticks, lastTick, loading, feedStatus, isFresh };
}
