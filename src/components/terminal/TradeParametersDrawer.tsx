'use client';

import React from 'react';
import { X } from 'lucide-react';
import { MarketIcon } from '@/components/MarketIcon';

interface TradeParametersDrawerProps {
  open: boolean;
  title: string;
  symbol: string;
  side?: 'BUY' | 'SELL' | 'TRADE';
  onClose: () => void;
  children: React.ReactNode;
}

/** Shared mobile execution sheet used by Forex and Derived terminals. */
export default function TradeParametersDrawer({ open, title, symbol, side = 'TRADE', onClose, children }: TradeParametersDrawerProps) {
  if (!open) return null;
  return (
    <div className="trade-parameters-dialog fixed inset-0 z-[600] flex w-full min-w-0 items-center justify-center overflow-hidden p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close trade parameters" className="absolute inset-0 bg-[#0A0A0A]/60 backdrop-blur-sm animate-in fade-in" onClick={onClose} />
      <section className="relative flex h-[min(84dvh,720px)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-2rem)] w-[calc(100vw-2rem)] min-w-0 max-w-lg trade-parameters-panel flex-col min-h-0 overflow-hidden rounded-2xl border border-[#E4E4E4] bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex shrink-0 items-center justify-between border-b border-[#E4E4E4] bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <MarketIcon symbol={symbol} size="sm" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#0A0A0A]">{title}</h2>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Trade parameters</p>
            </div>
            {side !== 'TRADE' && <span className={side === 'BUY' ? 'rounded-md bg-[#16835B]/10 px-2 py-1 text-[9px] font-bold uppercase text-[#16835B]' : 'rounded-md bg-[#C43D3D]/10 px-2 py-1 text-[9px] font-bold uppercase text-[#C43D3D]'}>{side}</span>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#0A0A0A]"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden overscroll-y-contain">{children}</div>
      </section>
    </div>
  );
}
