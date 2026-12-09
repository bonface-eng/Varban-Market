'use client';

import AppSelect from '@/components/ui/app-select';

import { useMemo, useState } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { runAutomationBacktest, type BacktestBar, type BacktestResult } from '@/app/lib/automations/backtest';
import { useAccountMode } from '@/app/lib/use-account-mode';

type Props = { automations: any[]; records: any[] };
const field = 'w-full rounded-lg border border-[#DDE8DF] bg-white px-3 py-2.5 text-sm text-[#172B45]';

function buildBars(records: any[], symbol: string, intervalSeconds: number): BacktestBar[] {
  const ticks = records
    .filter(row => row.recordType === 'derived_tick_chunk' && row.symbol === symbol && Array.isArray(row.ticks))
    .flatMap(row => row.ticks)
    .filter((tick: any) => Number.isSafeInteger(tick.tick) && Number.isFinite(tick.price) && tick.price > 0 && Number.isFinite(tick.time))
    .sort((a: any, b: any) => a.time - b.time || a.tick - b.tick);
  const unique = Array.from(new Map(ticks.map((tick: any) => [tick.tick, tick])).values()) as any[];
  const buckets = new Map<number, BacktestBar>();
  for (const tick of unique) {
    const time = Math.floor((tick.time / 1000) / intervalSeconds) * intervalSeconds;
    const existing = buckets.get(time);
    if (!existing) buckets.set(time, { time, open: tick.price, high: tick.price, low: tick.price, close: tick.price, volume: 1 });
    else {
      existing.high = Math.max(existing.high, tick.price);
      existing.low = Math.min(existing.low, tick.price);
      existing.close = tick.price;
      existing.volume = Number(existing.volume || 0) + 1;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export default function DerivedAutomationBacktest({ automations, records }: Props) {
  const { user } = useUser();
  const db = useFirestore();
  const { demoBalance, profileLoading } = useAccountMode();
  const candidates = useMemo(() => automations.filter(item => item.marketType === 'derived' && item.strategyId), [automations]);
  const [automationId, setAutomationId] = useState('');
  const selected = candidates.find(item => item.id === automationId) || candidates[0];
  const [interval, setInterval] = useState(60);
  const [stake, setStake] = useState(1);
  const [maxStake, setMaxStake] = useState(100);
  const [stopLoss, setStopLoss] = useState(0);
  const [takeProfit, setTakeProfit] = useState(0);
  const [martingale, setMartingale] = useState(false);
  const [multiplier, setMultiplier] = useState(2);
  const [maxSteps, setMaxSteps] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [saved, setSaved] = useState(false);

  const bars = useMemo(() => selected ? buildBars(records, selected.symbol, interval) : [], [records, selected?.symbol, interval]);
  const savedBacktests = useMemo(() => records.filter(row => row.recordType === 'backtest' && row.marketType === 'derived').sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)).slice(0, 10), [records]);
  const run = async () => {
    if (profileLoading) { setError('Loading your persisted demo account balance. Try again in a moment.'); return; }
    if (!Number.isFinite(demoBalance) || demoBalance <= 0) { setError('A funded demo account is required to run this backtest.'); return; }
    if (!selected) { setError('Create a Derived Terminal automation first.'); return; }
    if (bars.length < 30) { setError(`Only ${bars.length} historical candles are available. Keep the Derived Terminal open to collect more real feed data, then try again.`); return; }
    if (![stake, maxStake, stopLoss, takeProfit, multiplier, maxSteps].every(Number.isFinite) || stake <= 0 || maxStake < stake || stopLoss < 0 || stopLoss > 50 || takeProfit < 0 || takeProfit > 50 || multiplier < 1 || multiplier > 5 || maxSteps < 0 || maxSteps > 10) {
      setError('Check the stake, risk limits and martingale settings.'); return;
    }
    setBusy(true); setError(''); setSaved(false); setResult(null);
    try {
      const simulation = runAutomationBacktest({
        strategyId: selected.strategyId, bars, stake, maxStake,
        initialBalance: demoBalance,
        stopLossPercent: stopLoss, takeProfitPercent: takeProfit,
        martingaleEnabled: martingale, martingaleMultiplier: multiplier, maxMartingaleSteps: maxSteps,
        maxDailyLoss: Number(selected.maxDailyLoss ?? 50),
      });
      setResult(simulation);
      if (user && db) {
        await setDoc(doc(db, `users/${user.uid}/bots/backtest_derived_${Date.now()}`), {
          recordType: 'backtest',
          marketType: 'derived',
          automationId: selected.id,
          automationName: selected.name,
          strategyId: selected.strategyId,
          symbol: selected.symbol,
          dataSource: 'Varban synthetic tick archive',
          intervalSeconds: interval,
          dataStart: simulation.data.firstTime,
          dataEnd: simulation.data.lastTime,
          barsCount: bars.length,
          result: { ...simulation, trades: simulation.trades.slice(-250), equity: simulation.equity.slice(-500) },
          config: { initialBalance: demoBalance, stake, maxStake, stopLoss, takeProfit, martingale, multiplier, maxSteps },
          createdAt: Date.now(),
        });
        setSaved(true);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Derived backtest failed.'); }
    finally { setBusy(false); }
  };

  const money = (value: number) => `${value < 0 ? '-' : ''}$${Math.abs(value).toFixed(2)}`;
  return <section className="space-y-5">
    <div className="rounded-xl border border-[#DDE8DF] bg-white p-5">
      <div><h2 className="text-lg font-semibold text-[#172B45]">Derived strategy backtest</h2><p className="mt-1 text-xs leading-5 text-[#788596]">Test a saved Derived automation against synthetic tick observations archived from your signed-in terminal. Candles are aggregated from actual saved ticks; no sample history is generated.</p></div>
      {candidates.length === 0 ? <p className="mt-4 rounded-lg border border-dashed border-[#DDE8DF] p-5 text-sm text-[#788596]">Create a Derived Terminal automation in the Marketplace before running a test.</p> : <>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Automation<AppSelect className={field} value={selected?.id || ''} onChange={event => setAutomationId(event.target.value)}>{candidates.map(item => <option key={item.id} value={item.id}>{item.name} · {item.symbol}</option>)}</AppSelect></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Candle window<AppSelect className={field} value={interval} onChange={event => setInterval(Number(event.target.value))}><option value={60}>1 minute</option><option value={300}>5 minutes</option><option value={900}>15 minutes</option></AppSelect></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Base stake (USD)<input className={field} type="number" min="0.01" step="0.01" value={stake} onChange={event => setStake(Number(event.target.value))}/></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Maximum stake<input className={field} type="number" min="0.01" step="0.01" value={maxStake} onChange={event => setMaxStake(Number(event.target.value))}/></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Stop loss (%)<input className={field} type="number" min="0" max="50" step="0.1" value={stopLoss} onChange={event => setStopLoss(Number(event.target.value))}/></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Take profit (%)<input className={field} type="number" min="0" max="50" step="0.1" value={takeProfit} onChange={event => setTakeProfit(Number(event.target.value))}/></label>
          <label className="flex items-center gap-2 rounded-lg border border-[#DDE8DF] p-3 text-xs font-semibold text-[#263445]"><input type="checkbox" checked={martingale} onChange={event => setMartingale(event.target.checked)}/> Simulate martingale</label>
          {martingale && <><label className="space-y-1 text-[11px] font-semibold text-[#788596]">Loss multiplier<input className={field} type="number" min="1" max="5" step="0.1" value={multiplier} onChange={event => setMultiplier(Number(event.target.value))}/></label><label className="space-y-1 text-[11px] font-semibold text-[#788596]">Maximum steps<input className={field} type="number" min="0" max="10" value={maxSteps} onChange={event => setMaxSteps(Number(event.target.value))}/></label></>}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-[10px] text-[#788596]">Archived ticks: {records.filter(row => row.recordType === 'derived_tick_chunk' && row.symbol === selected?.symbol).reduce((sum, row) => sum + (row.ticks?.length || 0), 0)} · Aggregated candles: {bars.length}</p><button type="button" onClick={run} disabled={busy} className="rounded-lg bg-[#172B45] px-5 py-3 text-xs font-semibold text-white disabled:opacity-50">{busy ? 'Running backtest…' : 'Run Derived backtest'}</button></div>
      </>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-[#FEF3F2] p-3 text-xs text-[#B42318]">{error}</p>}
      {saved && <p role="status" className="mt-3 text-xs font-semibold text-[#35B83A]">Backtest and performance snapshot saved to your account.</p>}
    </div>
    {savedBacktests.length > 0 && <div className="rounded-xl border border-[#DDE8DF] bg-white p-5"><h3 className="text-sm font-semibold text-[#172B45]">Saved Derived backtests</h3><div className="mt-3 divide-y divide-[#F0F2F5]">{savedBacktests.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"><div><p className="font-semibold text-[#263445]">{item.automationName || item.symbol} · {item.symbol}</p><p className="mt-1 text-[#788596]">{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Saved test'} · {item.barsCount || 0} candles · {item.intervalSeconds || 60}s candles</p></div><div className="text-right"><p className="font-semibold tabular-nums text-[#172B45]">{money(Number(item.result?.netProfit || 0))}</p><p className="text-[#788596]">{Number(item.result?.returnPercent || 0).toFixed(2)}% return</p></div></div>)}</div></div>}
    {result && <div className="space-y-4">
      <p className="rounded-lg border border-[#DDE8DF] bg-white p-3 text-xs text-[#788596]">Source: saved Varban synthetic ticks · {result.data.candleCount} candles · {result.data.firstTime ? new Date(result.data.firstTime * 1000).toLocaleString() : '—'} to {result.data.lastTime ? new Date(result.data.lastTime * 1000).toLocaleString() : '—'} · This is a historical simulation, not a prediction or a live order.</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[['Net P/L', money(result.netProfit)],['Return', result.returnPercent.toFixed(2)+'%'],['Win rate', result.winRate.toFixed(1)+'%'],['Trades', String(result.tradeCount)],['Max drawdown', result.maxDrawdownPercent.toFixed(2)+'%'],['Profit factor', Number.isFinite(result.profitFactor)?result.profitFactor.toFixed(2):'∞'],['Average win', money(result.averageWin)],['Average loss', money(result.averageLoss)]].map(([label,value])=><div key={label} className="rounded-xl border border-[#DDE8DF] bg-white p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-[#788596]">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums text-[#172B45]">{value}</p></div>)}</div>
      {result.warnings.map(warning=><p key={warning} className="rounded-lg border border-[#F2D6A5] bg-[#FFFAEB] p-3 text-xs text-[#8A4B12]">{warning}</p>)}
      <div className="overflow-x-auto rounded-xl border border-[#DDE8DF] bg-white"><table className="w-full min-w-[650px] text-left text-xs"><thead className="bg-[#F7FBF7] text-[10px] uppercase text-[#788596]"><tr>{['Entry','Exit','Side','Stake','P/L','Exit reason'].map(label=><th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>{result.trades.slice(-100).reverse().map((trade,index)=><tr key={trade.entryTime+'-'+index} className="border-t border-[#F0F2F5]"><td className="px-4 py-3">{new Date(trade.entryTime*1000).toLocaleString()}</td><td className="px-4 py-3">{new Date(trade.exitTime*1000).toLocaleString()}</td><td className="px-4 py-3">{trade.side}</td><td className="px-4 py-3">{money(trade.stake)}</td><td className={trade.pnl>=0?'px-4 py-3 text-[#35B83A]':'px-4 py-3 text-[#B42318]'}>{money(trade.pnl)}</td><td className="px-4 py-3">{trade.reason}</td></tr>)}</tbody></table></div>
    </div>}
  </section>;
}
