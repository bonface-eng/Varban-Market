'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, runTransaction, updateDoc } from 'firebase/firestore';
import { useUser, useFirestore } from '@/firebase';
import { useAccountMode } from '@/app/lib/use-account-mode';
import { fetchLivePrice, isFreshQuote } from '@/app/lib/market-service';
import { placeTrade } from '@/app/lib/trades';
import { placeLiveTrade, newIdempotencyKey } from '@/app/lib/live-trading';
import { useAutomationEngine } from '@/app/lib/automations/use-automation-engine';
import { useSyntheticFeed } from '@/app/lib/synthetic/use-synthetic-feed';
import { useDerivedLedger } from '@/app/lib/synthetic/use-derived-ledger';

type Automation = { id: string; recordType?: string; enabled?: boolean; marketType?: 'standard' | 'derived'; symbol?: string; [key: string]: any };
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);

function StandardBackgroundWorker({ symbol, mode }: { symbol: string; mode: 'REAL' | 'DEMO' }) {
  const { user, db } = useAccountMode();
  const [price, setPrice] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    const poll = async () => {
      const snapshot = await fetchLivePrice(symbol);
      if (!active) return;
      if (isFreshQuote(snapshot)) setPrice(snapshot.price);
      else setPrice(null);
    };
    void poll();
    const timer = setInterval(() => void poll(), 4000);
    return () => { active = false; clearInterval(timer); };
  }, [symbol]);
  useAutomationEngine({
    marketType: 'standard', symbol, price, accountMode: mode,
    execute: async (signal, automation, currentPrice) => {
      const stake = Number(automation.stake);
      const sl = Number(automation.stopLossPercent || 0) > 0 ? currentPrice * (signal === 'BUY' ? 1 - Number(automation.stopLossPercent) / 100 : 1 + Number(automation.stopLossPercent) / 100) : undefined;
      const tp = Number(automation.takeProfitPercent || 0) > 0 ? currentPrice * (signal === 'BUY' ? 1 + Number(automation.takeProfitPercent) / 100 : 1 - Number(automation.takeProfitPercent) / 100) : undefined;
      if (mode === 'REAL') {
        return placeLiveTrade(user, {
          symbol,
          side: signal,
          stake,
          leverage: 1,
          expectedPrice: currentPrice,
          mode: 'SPOT',
          orderType: 'MARKET',
          stopLoss: sl,
          takeProfit: tp,
          automationId: automation.id,
          strategyId: automation.strategyId,
          signal,
          signalPrice: currentPrice,
        }, newIdempotencyKey());
      }
      return placeTrade(db, user?.uid, 'DEMO', {
        symbol, side: signal, mode: 'SPOT', orderType: 'MARKET',
        amount: stake, entryPrice: currentPrice, leverage: 1,
        positionSize: stake,
        automationId: automation.id,
        sl,
        tp,
      });
    },
  });
  return null;
}

function DerivedBackgroundWorker({ symbol, mode }: { symbol: string; mode: 'REAL' | 'DEMO' }) {
  const { ticks, lastTick, isFresh } = useSyntheticFeed(symbol, 500, mode === 'REAL' ? 'DERIV' : 'SYNTHETIC');
  const ledger = useDerivedLedger(symbol, ticks, lastTick, mode);
  useAutomationEngine({
    marketType: 'derived', symbol, price: isFresh ? lastTick?.price : null, accountMode: mode,
    execute: async (signal, automation, price) => {
      return ledger.place({
        symbol, automationId: automation.id, strategyId: automation.strategyId,
        type: 'RISE_FALL', side: signal === 'BUY' ? 'RISE' : 'FALL',
        digit: 0, stake: Number(automation.stake), duration: 5, unit: 'ticks',
        signal, signalPrice: price,
      });
    },
  });
  return null;
}

export default function BackgroundAutomationHost() {
  const { user, mode } = useAccountMode();
  const db = useFirestore();
  const [records, setRecords] = useState<Automation[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [controlError, setControlError] = useState('');
  const [stopping, setStopping] = useState(false);
  useEffect(() => {
    if (!db || !user?.uid) { setRecords([]); setSettings(null); return; }
    return onSnapshot(collection(db, `users/${user.uid}/bots`), snapshot => {
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Automation));
      setRecords(rows.filter(row => row.recordType === 'automation'));
      setSettings(rows.find(row => row.id === 'settings' && row.recordType === 'settings') || null);
    }, error => console.error('Background automation settings listener failed:', error));
  }, [db, user?.uid]);

  // Settlement accounting stays mounted across every client route, even with background trading disabled.
  useEffect(() => {
    if (!db || !user?.uid) return;
    return onSnapshot(collection(db, 'users/' + user.uid + '/positions'), snapshot => {
      const closed = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as any))
        .filter(position => position.status === 'Closed' && position.automationId &&
          !position.automationSettlementProcessed && Number.isFinite(Number(position.profit)));
      for (const position of closed) {
        const positionRef = doc(db, 'users/' + user.uid + '/positions/' + position.id);
        const automationRef = doc(db, 'users/' + user.uid + '/bots/' + position.automationId);
        const settingsRef = doc(db, 'users/' + user.uid + '/bots/settings');
        void runTransaction(db, async transaction => {
          const [positionSnapshot, automationSnapshot, settingsSnapshot] = await Promise.all([
            transaction.get(positionRef), transaction.get(automationRef), transaction.get(settingsRef),
          ]);
          if (!positionSnapshot.exists() || positionSnapshot.data().automationSettlementProcessed) return;
          if (!automationSnapshot.exists()) {
            transaction.update(positionRef, { automationSettlementProcessed: true });
            return;
          }
          const automation = automationSnapshot.data() as any;
          const settings: Record<string, any> = { maxStake: 100, maxDailyLoss: 250, ...(settingsSnapshot.exists() ? settingsSnapshot.data() : {}) };
          const closedAt = Number(positionSnapshot.data().closedAt || Date.now());
          const day = utcDay(closedAt);
          const pnl = Number(positionSnapshot.data().profit || 0);
          const loss = Math.max(0, -pnl);
          const automationLoss = automation.dailyLossDate === day ? Number(automation.dailyLossAmount || 0) : 0;
          const globalLoss = settings.dailyLossDate === day ? Number(settings.dailyLossAmount || 0) : 0;
          const openedAt = Number(positionSnapshot.data().timestamp || 0);
          const afterManualReset = openedAt > Number(automation.martingaleResetAt || 0);
          const step = loss > 0 && automation.martingaleEnabled && afterManualReset
            ? Math.min(Math.max(0, Number(automation.maxMartingaleSteps ?? 3)), Number(automation.martingaleStep || 0) + 1)
            : 0;
          const multiplier = Math.max(1, Math.min(5, Number(automation.martingaleMultiplier || 2)));
          const baseStake = Number(automation.stake || 0);
          const nextStake = automation.martingaleEnabled
            ? Math.min(Number(automation.maxStake || settings.maxStake || 100), baseStake * multiplier ** step)
            : baseStake;
          transaction.update(positionRef, { automationSettlementProcessed: true });
          transaction.update(automationRef, {
            lastSettledOrderId: position.id, lastSettledPnl: pnl, lastSettledAt: closedAt,
            dailyLossDate: day, dailyLossAmount: automationLoss + loss,
            martingaleStep: step, nextStake, updatedAt: Date.now(),
          });
          if (settingsSnapshot.exists()) transaction.update(settingsRef, { dailyLossDate: day, dailyLossAmount: globalLoss + loss });
          else transaction.set(settingsRef, { recordType: 'settings', dailyLossDate: day, dailyLossAmount: loss }, { merge: true });
        }).catch(error => console.error('Automation settlement tracking failed:', error));
      }
    }, error => console.error('Automation settlement listener failed:', error));
  }, [db, user?.uid]);

  const workers = useMemo(() => {
    if (!settings?.enabled || !settings?.backgroundEnabled) return [];
    return Array.from(new Map(records.filter(a => a.enabled && a.symbol && a.marketType).map(a => [`${a.marketType}:${a.symbol}`, { marketType: a.marketType!, symbol: a.symbol! }])).values());
  }, [records, settings]);

  const runnerActive = Boolean(settings?.enabled && settings?.backgroundEnabled && workers.length);
  const pauseAll = async () => {
    if (!db || !user?.uid || stopping) return;
    setStopping(true); setControlError('');
    try {
      await updateDoc(doc(db, 'users/' + user.uid + '/bots/settings'), { enabled: false, backgroundEnabled: false, updatedAt: Date.now() });
      setSettings((value: any) => ({ ...value, enabled: false, backgroundEnabled: false }));
    } catch { setControlError('Could not pause the automation engine.'); }
    finally { setStopping(false); }
  };

  return <>
    {settings?.backgroundEnabled && <div role="status" className="fixed bottom-4 right-4 z-[950] flex max-w-[min(92vw,390px)] items-center gap-3 rounded-xl border border-[#DDE8DF] bg-white px-4 py-3 shadow-xl">
      <span className={"h-2.5 w-2.5 shrink-0 rounded-full " + (runnerActive ? 'bg-[#12B76A]' : 'bg-[#F79009]')} />
      <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-[#172B45]">{runnerActive ? 'Background automations active' : 'Background mode enabled · engine paused'}</span><span className="block text-[10px] text-[#788596]">{workers.length} instrument worker(s) · {mode} · browser must remain open</span>{controlError && <span className="block text-[10px] text-[#B42318]">{controlError}</span>}</span>
      <button type="button" onClick={pauseAll} disabled={stopping} className="shrink-0 rounded-lg bg-[#B42318] px-3 py-2 text-[10px] font-semibold text-white disabled:opacity-50">{stopping ? 'Pausing…' : 'Pause all'}</button>
    </div>}
    {workers.map(worker => worker.marketType === 'derived'
    ? <DerivedBackgroundWorker key={`derived:${worker.symbol}`} symbol={worker.symbol} mode={mode} />
    : <StandardBackgroundWorker key={`standard:${worker.symbol}`} symbol={worker.symbol} mode={mode} />)}
  </>;
}
