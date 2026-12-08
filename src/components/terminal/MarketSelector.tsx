'use client';

/**
 * @fileOverview Institutional Market Selector.
 * Updated: Supports category filtering to isolate Derived markets from Standard markets.
 */

import React, { useState, useMemo } from 'react';
import { Search, ChevronDown } from 'lucide-react';
import { AVAILABLE_INSTRUMENTS, Instrument } from '@/app/lib/instruments';
import { MarketIcon } from '@/components/MarketIcon';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';

interface MarketSelectorProps {
  activeSymbol: string;
  onSelect: (inst: Instrument) => void;
  livePrices: Record<string, { price: number; percent: number }>;
  allowedCategories?: string[];
  compact?: boolean;
}

export default function MarketSelector({ 
  activeSymbol, 
  onSelect, 
  livePrices,
  allowedCategories,
  compact = false,
}: MarketSelectorProps) {
  const { locale } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const activeInst = useMemo(() => 
    AVAILABLE_INSTRUMENTS.find(i => i.symbol === activeSymbol) || AVAILABLE_INSTRUMENTS[0]
  , [activeSymbol]);

  const filtered = useMemo(() => {
    return AVAILABLE_INSTRUMENTS.filter(i => {
      const catMatch = !allowedCategories || allowedCategories.includes(i.category);
      const searchMatch = i.symbol.toLowerCase().includes(search.toLowerCase()) || 
                          i.name.toLowerCase().includes(search.toLowerCase());
      return catMatch && searchMatch && i.executionEnabled !== false;
    });
  }, [allowedCategories, search]);

  const isSynthetic = activeInst.category === 'Synthetic Indices';
  const volNumber = activeInst.symbol.replace(/\D/g, '');

  return (
    <div className="relative flex items-center">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center bg-transparent hover:bg-[#F7F7F5]/50 transition-colors group",
          compact ? "h-10 w-full min-w-0 max-w-full gap-2" : "h-14 min-w-[200px] space-x-3"
        )}
      >
        {isSynthetic ? (
          <div className="w-8 h-8 rounded-full bg-[#16835B] flex items-center justify-center shadow-sm shrink-0">
            <span className="text-[10px] font-bold text-white font-mono">{volNumber || '10'}</span>
          </div>
        ) : (
          <MarketIcon symbol={activeInst.symbol} size="sm" />
        )}
        
        <div className="text-left min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-widest block leading-none truncate",
              isSynthetic ? "text-[#0055FF]" : "text-[#0A0A0A]"
            )}>
              {isSynthetic ? `${activeInst.name}` : activeInst.symbol}
            </span>
            <ChevronDown className={cn("w-3 h-3 text-[#6B7280] transition-transform", isOpen && "rotate-180")} />
          </div>
          <span className={cn(
            "text-[8px] font-bold uppercase tracking-widest block mt-1 truncate",
            isSynthetic ? "text-[#16835B]" : "text-[#6B7280]"
          )}>
            {isSynthetic ? "Synthetic Node v4.2" : activeInst.name}
          </span>
        </div>
      </button>

      {isOpen && (
        <div className={cn(
          "absolute top-full left-0 bg-white border border-[#E4E4E4] shadow-2xl z-[600] animate-in fade-in slide-in-from-top-1 duration-200 rounded-2xl overflow-hidden mt-2",
          compact ? "w-[min(400px,calc(100vw-1.5rem))] max-h-[min(70dvh,560px)]" : "w-[min(400px,calc(100vw-2rem))] max-h-[min(70vh,560px)]"
        )}>
          <div className="p-4 border-b border-[#E4E4E4] bg-white">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
              <input 
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={c(locale, "searchRegistry")}
                className="w-full pl-10 pr-4 py-2.5 bg-[#F7F7F5] border border-[#E4E4E4] text-xs focus:outline-none focus:border-[#0055FF] rounded-xl"
              />
            </div>
          </div>

          <div className="max-h-[min(56dvh,440px)] overflow-y-auto overscroll-contain no-scrollbar divide-y divide-[#F7F7F5] bg-white">
            {filtered.map(inst => {
              const live = livePrices[inst.symbol];
              const instVol = inst.symbol.replace(/\D/g, '');
              const isInstSynthetic = inst.category === 'Synthetic Indices';

              return (
                <button
                  key={inst.symbol}
                  onClick={() => { onSelect(inst); setIsOpen(false); }}
                  className={cn(
                    "w-full p-4 flex items-center justify-between hover:bg-[#F7F7F5] transition-colors group",
                    activeSymbol === inst.symbol && "bg-[#0055FF]/5"
                  )}
                >
                  <div className="flex items-center gap-4">
                    {isInstSynthetic ? (
                      <div className="w-8 h-8 rounded-full bg-[#16835B] flex items-center justify-center shrink-0">
                         <span className="text-[10px] font-bold text-white font-mono">{instVol}</span>
                      </div>
                    ) : (
                      <MarketIcon symbol={inst.symbol} size="sm" />
                    )}
                    <div className="text-left">
                      <span className="text-xs font-mono font-bold text-[#0A0A0A] group-hover:text-[#0055FF] transition-colors uppercase">{inst.symbol}</span>
                      <span className="text-[9px] text-[#6B7280] uppercase block">{inst.name}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold block">
                      {live?.price?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || "---"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
