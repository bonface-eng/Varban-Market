'use client';

import React, { useMemo } from 'react';
import { Instrument } from '@/app/lib/instruments';
import { Activity, Info } from 'lucide-react';

interface SyntheticAnalysisProps {
  activeInst: Instrument;
  livePrice: number | null;
  ticks?: { price: number; tick?: number; time?: number }[];
}

export default function SyntheticAnalysis({ activeInst, ticks = [] }: SyntheticAnalysisProps) {
  const metrics = useMemo(() => {
    const prices = ticks.map(tick => tick.price).filter(Number.isFinite);
    if (prices.length === 0) return null;
    const changes = prices.slice(1).map((price, index) => price - prices[index]);
    const gains = changes.filter(value => value > 0).reduce((sum, value) => sum + value, 0);
    const losses = Math.abs(changes.filter(value => value < 0).reduce((sum, value) => sum + value, 0));
    const averageGain = changes.length ? gains / changes.length : 0;
    const averageLoss = changes.length ? losses / changes.length : 0;
    const momentum = averageLoss === 0
      ? (averageGain === 0 ? 50 : 100)
      : 100 - (100 / (1 + averageGain / averageLoss));
    const mean = prices.reduce((sum, value) => sum + value, 0) / prices.length;
    const variance = prices.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / prices.length;
    const first = prices[0];
    const last = prices[prices.length - 1];
    return {
      count: prices.length,
      change: last - first,
      changePercent: first ? ((last - first) / first) * 100 : 0,
      high: Math.max(...prices),
      low: Math.min(...prices),
      mean,
      dispersion: Math.sqrt(variance),
      momentum,
    };
  }, [ticks]);

  const items = metrics ? [
    { label: 'Sample size', value: String(metrics.count), detail: 'Observed ticks' },
    { label: 'Sample movement', value: (metrics.change >= 0 ? '+' : '') + metrics.change.toFixed(3), detail: (metrics.changePercent >= 0 ? '+' : '') + metrics.changePercent.toFixed(3) + '% across sample' },
    { label: 'Observed high / low', value: metrics.high.toFixed(2) + ' / ' + metrics.low.toFixed(2), detail: 'Range of loaded prices' },
    { label: 'Sample mean', value: metrics.mean.toFixed(3), detail: 'Average observed price' },
    { label: 'Price dispersion', value: metrics.dispersion.toFixed(4), detail: 'Standard deviation in sample' },
    { label: 'RSI-style momentum', value: metrics.momentum.toFixed(1), detail: 'Simple change-based estimate' },
  ] : [];

  return (
    <div className="space-y-4 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-[#0055FF]" /><h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#344054]">Observed market metrics</h3></div>
        <span className="rounded-full bg-[#F2F5FA] px-2.5 py-1 text-[10px] font-semibold text-[#667085]">{activeInst.symbol}</span>
      </div>
      {metrics ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item => <div key={item.label} className="min-w-0 rounded-xl border border-[#EAF0F7] bg-[#FBFCFE] p-3">
            <p className="text-[9px] font-semibold uppercase tracking-wider text-[#667085]">{item.label}</p>
            <p className="mt-2 break-words font-mono text-sm font-bold text-[#101828]">{item.value}</p>
            <p className="mt-1 text-[10px] text-[#98A2B3]">{item.detail}</p>
          </div>)}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#DCE3EE] bg-[#F8FAFD] p-6 text-center text-xs text-[#667085]">Waiting for observed ticks to calculate market metrics.</div>
      )}
      <div className="flex items-start gap-2 rounded-xl border border-[#E3EAF5] bg-[#F8FAFD] p-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#667085]" />
        <p className="text-[10px] leading-5 text-[#667085]">These statistics describe the currently loaded price sample. They are not verified predictive signals and should not be interpreted as a recommendation to enter a contract.</p>
      </div>
    </div>
  );
}
