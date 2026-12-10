'use client';

import React, { useMemo } from 'react';
import { cn } from '@/app/lib/utils';

interface DigitStatsProps {
  symbol: string;
  livePrice: number | null;
  ticks?: { price: number; tick?: number; time?: number }[];
  compact?: boolean;
}

export default function DigitStats({ symbol, livePrice, ticks = [], compact = false }: DigitStatsProps) {
  const { counts, total, lastDigit, leader } = useMemo(() => {
    const counts = Array.from({ length: 10 }, () => 0);
    for (const tick of ticks) {
      if (!Number.isFinite(tick.price)) continue;
      const digit = Math.abs(Math.trunc(Number(tick.price.toFixed(2)) * 100)) % 10;
      counts[digit] += 1;
    }
    const total = counts.reduce((sum, count) => sum + count, 0);
    const lastDigit = livePrice === null ? null : Math.abs(Math.trunc(Number(livePrice.toFixed(2)) * 100)) % 10;
    const leader = total ? counts.indexOf(Math.max(...counts)) : null;
    return { counts, total, lastDigit, leader };
  }, [ticks, livePrice, symbol]);

  return (
    <section className={cn("bg-white", compact ? "space-y-2" : "space-y-4")} aria-label="Last digit frequency">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-[#191719]">Last Digit Intelligence</h3>
          <p className="mt-1 text-[10px] text-[#777477]">{symbol} · {total} observed ticks</p>
        </div>
        <span className="rounded-full border border-[#E7E3E0] px-2.5 py-1 text-[9px] font-semibold text-[#191719]">
          {leader === null ? 'Collecting' : `Most frequent: ${leader}`}
        </span>
      </div>

      <div className={cn("grid grid-cols-5 gap-x-2", compact ? "gap-y-2" : "gap-y-4")}>
        {counts.map((count, digit) => {
          const pct = total ? count / total * 100 : 0;
          const aboveExpected = pct >= 10;
          const isCurrent = lastDigit === digit;
          const color = total === 0 ? '#E7E3E0' : aboveExpected ? '#16A36A' : '#D92D20';
          const circumference = 2 * Math.PI * 21;
          const dashLength = total ? Math.max(2, pct / 100 * circumference) : 2;
          return (
            <div key={digit} className="flex flex-col items-center gap-1.5">
              <div className={cn("relative grid place-items-center", compact ? "h-11 w-11" : "h-14 w-14")} aria-label={`Digit ${digit}: ${count} ticks, ${pct.toFixed(1)} percent`}>
                <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="24" cy="24" r="21" fill="none" stroke="#E7E3E0" strokeWidth="5" />
                  <circle cx="24" cy="24" r="21" fill="none" stroke={color} strokeWidth="5" strokeDasharray={`${dashLength} ${circumference}`} strokeLinecap="round" />
                </svg>
                <span className={cn("relative grid h-[calc(100%-10px)] w-[calc(100%-10px)] place-items-center rounded-full border bg-white font-mono text-base font-bold text-[#191719]", isCurrent ? "border-[#191719] shadow-[0_0_0_2px_rgba(52,64,84,0.12)]" : "border-[#E7E3E0]")}>{digit}</span>
                {isCurrent && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#191719]" />}
              </div>
              <span className="text-[10px] font-semibold tabular-nums text-[#191719]">{pct.toFixed(1)}%</span>
              <span className="text-[9px] tabular-nums text-[#777477]">{count} ticks</span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7EFE8] pt-3 text-[9px] text-[#777477]">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#16A36A]" /> Above 10% sample share</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#D92D20]" /> Below 10% sample share</span>
        <span className="font-semibold text-[#191719]">Current: {lastDigit === null ? '—' : lastDigit}</span>
      </div>
      {!compact && <p className="text-[9px] leading-4 text-[#777477]">
        Frequency rings describe the observed sample only. The highlight follows each incoming tick; historical frequency does not predict the next digit.
      </p>}
    </section>
  );
}
