'use client';

import AppSelect from '@/components/ui/app-select';

import { useMemo, useState } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { getTVSymbol } from '@/app/lib/tradingview-symbols';
import { runAutomationBacktest } from '@/app/lib/automations/backtest';
import type { BacktestBar, BacktestResult } from '@/app/lib/automations/backtest';
import { useAccountMode } from '@/app/lib/use-account-mode';

type Props = { automations: Array<any> };
const field = 'rounded-lg border border-[#DDE8DF] bg-white px-3 py-2.5 text-sm text-[#172B45]';

export default function AutomationBacktest({ automations }: Props) {
  const { user } = useUser();
  const db = useFirestore();
  const { demoBalance, profileLoading } = useAccountMode();
  const candidates = useMemo(() => automations.filter(a => a.marketType === 'standard' && a.strategyId), [automations]);
  const [automationId, setAutomationId] = useState('');
  const selected = candidates.find(a => a.id === automationId) || candidates[0];
  const [interval, setInterval] = useState('1min');
  const [stake, setStake] = useState(10);
  const [stopLoss, setStopLoss] = useState(1);
  const [takeProfit, setTakeProfit] = useState(2);
  const [spread, setSpread] = useState(0.02);
  const [slippage, setSlippage] = useState(0.02);
  const [fee, setFee] = useState(0);
  const [martingale, setMartingale] = useState(false);
  const [multiplier, setMultiplier] = useState(2);
  const [maxSteps, setMaxSteps] = useState(3);
  const [maxStake, setMaxStake] = useState(100);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState('');
  const [barsCount, setBarsCount] = useState(0);
  const [result, setResult] = useState<BacktestResult | null>(null);

  const run = async () => {
    if (profileLoading) { setError('Loading your persisted demo account balance. Try again in a moment.'); return; }
    if (!Number.isFinite(demoBalance) || demoBalance <= 0) { setError('A funded demo account is required to run this backtest.'); return; }
    if (!selected) { setError('Create a Markets Terminal automation first.'); return; }
    if (![stake, maxStake, stopLoss, takeProfit, spread, slippage, fee, multiplier, maxSteps].every(Number.isFinite) || stake <= 0 || maxStake < stake || stopLoss < 0 || stopLoss > 50 || takeProfit < 0 || takeProfit > 50 || spread < 0 || spread > 50 || slippage < 0 || slippage > 50 || fee < 0 || fee > 50 || multiplier < 1 || multiplier > 5 || maxSteps < 0 || maxSteps > 10) { setError('Check stake, execution costs, stop/take-profit and martingale settings.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const params = new URLSearchParams({ type: 'time_series', symbol: selected.symbol, interval, outputsize: '300' });
      const response = await fetch('/api/market-data?' + params.toString(), { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload.data)) throw new Error(payload.error || 'Historical candles are unavailable for this market.');
      const bars = payload.data as BacktestBar[];
      if (bars.length < 30) throw new Error('The selected provider returned fewer than 30 candles. Check the symbol, interval and data-provider API limits.');
      const simulation = runAutomationBacktest({
        strategyId: selected.strategyId, bars, stake, maxStake, stopLossPercent: stopLoss,
        takeProfitPercent: takeProfit, spreadPercent: spread, slippagePercent: slippage, feePercent: fee,
        initialBalance: demoBalance,
        maxDailyLoss: Number(selected.maxDailyLoss ?? 50),
        martingaleEnabled: martingale, martingaleMultiplier: multiplier, maxMartingaleSteps: maxSteps,
      });
      setSource(payload.provider || 'Unknown provider');
      setBarsCount(bars.length);
      setResult(simulation);
      if (user && db) {
        await setDoc(doc(db, `users/${user.uid}/bots/backtest_${Date.now()}`), {
          recordType: 'backtest', automationId: selected.id, automationName: selected.name,
          strategyId: selected.strategyId, symbol: selected.symbol, provider: payload.provider || 'Unknown',
          tradingViewSymbol: getTVSymbol(selected.symbol), interval, barsCount: bars.length,
          result: { ...simulation, trades: simulation.trades.slice(-250), equity: simulation.equity.slice(-500) },
          config: { initialBalance: demoBalance, stake, maxStake, stopLoss, takeProfit, spread, slippage, fee, maxDailyLoss: Number(selected.maxDailyLoss ?? 50), martingale, multiplier, maxSteps },
          createdAt: Date.now(),
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Backtest failed.');
    } finally { setLoading(false); }
  };

  const money = (v: number) => `${v < 0 ? '-' : ''}$${Math.abs(v).toFixed(2)}`;
  return (
    <section className="space-y-5">
      <div className="rounded-xl border border-[#DDE8DF] bg-white p-5">
        <div><h2 className="text-lg font-semibold text-[#172B45]">Strategy backtest</h2><p className="mt-1 text-xs leading-5 text-[#788596]">Simulate a saved Markets Terminal strategy against historical OHLC candles. Results are historical simulations, not forecasts.</p></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Automation<AppSelect className={field + ' w-full'} value={selected?.id || ''} onChange={e => setAutomationId(e.target.value)}>{candidates.map(a => <option key={a.id} value={a.id}>{a.name} · {a.symbol}</option>)}</AppSelect></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Candle interval<AppSelect className={field + ' w-full'} value={interval} onChange={e => setInterval(e.target.value)}><option value="1min">1 minute</option><option value="5min">5 minutes</option><option value="15min">15 minutes</option><option value="30min">30 minutes</option><option value="1day">1 day</option></AppSelect></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Base stake (USD)<input className={field + ' w-full'} type="number" min="1" value={stake} onChange={e => setStake(Number(e.target.value))} /></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Maximum stake<input className={field + ' w-full'} type="number" min="1" value={maxStake} onChange={e => setMaxStake(Number(e.target.value))} /></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Stop loss (%)<input className={field + ' w-full'} type="number" min="0" max="50" step="0.1" value={stopLoss} onChange={e => setStopLoss(Number(e.target.value))} /></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Take profit (%)<input className={field + ' w-full'} type="number" min="0" max="50" step="0.1" value={takeProfit} onChange={e => setTakeProfit(Number(e.target.value))} /></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Spread (%)<input className={field + ' w-full'} type="number" min="0" step="0.01" value={spread} onChange={e => setSpread(Number(e.target.value))} /></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Slippage (%)<input className={field + ' w-full'} type="number" min="0" step="0.01" value={slippage} onChange={e => setSlippage(Number(e.target.value))} /></label>
          <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Fee (%)<input className={field + ' w-full'} type="number" min="0" step="0.01" value={fee} onChange={e => setFee(Number(e.target.value))} /></label>
          <label className="flex items-center gap-2 rounded-lg border border-[#DDE8DF] p-3 text-xs font-semibold text-[#263445]"><input type="checkbox" checked={martingale} onChange={e => setMartingale(e.target.checked)} /> Simulate martingale</label>
          {martingale && <>
            <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Loss multiplier<input className={field + ' w-full'} type="number" min="1" max="5" step="0.1" value={multiplier} onChange={e => setMultiplier(Number(e.target.value))} /></label>
            <label className="space-y-1 text-[11px] font-semibold text-[#788596]">Maximum steps<input className={field + ' w-full'} type="number" min="0" max="10" value={maxSteps} onChange={e => setMaxSteps(Number(e.target.value))} /></label>
          </>}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-[10px] leading-5 text-[#788596]">TradingView reference: {selected ? getTVSymbol(selected.symbol) : '—'}. Candle data comes from the configured market-data provider, not from a TradingView private API.</p><button type="button" onClick={run} disabled={loading || !selected} className="rounded-lg bg-[#172B45] px-5 py-3 text-xs font-semibold text-white disabled:opacity-50">{loading ? 'Running backtest…' : 'Run backtest'}</button></div>
        {error && <p role="alert" className="mt-3 rounded-lg bg-[#FEF3F2] p-3 text-xs text-[#B42318]">{error}</p>}
      </div>
      {result && <div className="space-y-4">
        <div className="rounded-lg border border-[#DDE8DF] bg-white p-4 text-xs text-[#263445]">Source: <b>{source}</b> · {barsCount} candles · {result.data.firstTime ? new Date(result.data.firstTime * 1000).toLocaleString() : '—'} to {result.data.lastTime ? new Date(result.data.lastTime * 1000).toLocaleString() : '—'} · Missing intervals: <b>{result.data.missingIntervals}</b> · TradingView chart symbol mapping: <b>{selected ? getTVSymbol(selected.symbol) : ''}</b>. Candle source is the provider shown above, not TradingView. Data window is the latest 300 returned candles.</div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Net P/L', money(result.netProfit)], ['Return', result.returnPercent.toFixed(2) + '%'],
            ['Win rate', result.winRate.toFixed(1) + '%'], ['Market buy & hold', result.benchmarkReturnPercent.toFixed(2) + '%'],
            ['Vs. market', (result.outperformancePercent >= 0 ? '+' : '') + result.outperformancePercent.toFixed(2) + ' pp'], ['Max drawdown', result.maxDrawdownPercent.toFixed(2) + '%'],
            ['Trades', String(result.tradeCount)], ['Profit factor', Number.isFinite(result.profitFactor) ? result.profitFactor.toFixed(2) : '∞'],
            ['Max loss streak', String(result.maxConsecutiveLosses)],
            ['Average win', money(result.averageWin)], ['Average loss', money(result.averageLoss)],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-[#DDE8DF] bg-white p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-[#788596]">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums text-[#172B45]">{value}</p></div>)}
        </div>
        {result.warnings.map(w => <p key={w} className="rounded-lg border border-[#F2D6A5] bg-[#FFFAEB] p-3 text-xs text-[#8A4B12]">{w}</p>)}
        <div className="overflow-x-auto rounded-xl border border-[#DDE8DF] bg-white"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-[#F7FBF7] text-[10px] uppercase text-[#788596]"><tr>{['Entry','Exit','Side','Stake','P/L','Exit reason','MG step'].map(x => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{result.trades.slice(-100).reverse().map((t,i) => <tr key={t.entryTime + '-' + i} className="border-t border-[#F0F2F5]"><td className="px-4 py-3">{new Date(t.entryTime * 1000).toLocaleString()}</td><td className="px-4 py-3">{new Date(t.exitTime * 1000).toLocaleString()}</td><td className="px-4 py-3">{t.side}</td><td className="px-4 py-3">{money(t.stake)}</td><td className={t.pnl >= 0 ? 'px-4 py-3 text-[#35B83A]' : 'px-4 py-3 text-[#B42318]'}>{money(t.pnl)}</td><td className="px-4 py-3">{t.reason}</td><td className="px-4 py-3">{t.martingaleStep}</td></tr>)}</tbody></table></div>
      </div>}
    </section>
  );
}
