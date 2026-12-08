'use client';

/**
 * @fileOverview Institutional Market Navigation Sidebar (White Theme).
 * Supports instrument listing, search and category filtering for Synthetic Hub.
 */

import React, { useState } from 'react';
import { Instrument, AVAILABLE_INSTRUMENTS } from '@/app/lib/instruments';
import { cn } from '@/app/lib/utils';
import { Search, Globe, Zap, Activity, Star } from 'lucide-react';
import { useTranslation } from '@/app/lib/i18n-context';

interface MarketSidebarProps {
  activeSymbol: string;
  onSelect: (inst: Instrument) => void;
  livePrices: Record<string, { price: number; percent: number; status: string }>;
}

const CATEGORIES = [
  { id: 'Synthetic Indices', icon: Zap, labelKey: 'synthetic' },
  { id: 'Volatility Indices', icon: Activity, labelKey: 'volatility' },
  { id: 'Indices', icon: Globe, labelKey: 'equity' }
];

export default function MarketSidebar({ activeSymbol, onSelect, livePrices }: MarketSidebarProps) {
  const { t, formatNumber } = useTranslation();
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState('Synthetic Indices');

  const filtered = AVAILABLE_INSTRUMENTS.filter(i => {
    const isSynthetic = i.category === 'Synthetic Indices' || i.category === 'Indices';
    const searchMatch = i.symbol.toLowerCase().includes(search.toLowerCase()) || 
                        i.name.toLowerCase().includes(search.toLowerCase());
    return isSynthetic && searchMatch;
  });

  return (
    <div className="h-full flex flex-col bg-white border-r border-[#E4E4E4] overflow-hidden">
      <div className="p-4 space-y-4 shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6B7280]" />
          <input 
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t("workspace.market.search")}
            className="w-full pl-9 pr-4 py-2.5 bg-[#F7F7F5] border border-[#E4E4E4] text-[11px] text-[#0A0A0A] font-bold outline-none focus:border-[#0055FF] transition-all rounded-xl placeholder:text-[#6B7280]/50"
          />
        </div>

        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={cn(
                "px-3 py-1.5 border transition-all rounded-lg shrink-0 flex items-center justify-center gap-1.5 text-[9px] font-bold uppercase tracking-widest",
                activeCat === cat.id 
                  ? "bg-[#0A0A0A] border-[#0A0A0A] text-white shadow-sm" 
                  : "bg-white border-[#E4E4E4] text-[#6B7280] hover:bg-[#F7F7F5]"
              )}
            >
              <cat.icon className="w-3 h-3" />
              <span className="hidden sm:inline">{t(`workspace.market.${cat.labelKey}`)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-grow overflow-y-auto no-scrollbar divide-y divide-[#F7F7F5]">
        {filtered.map(inst => {
          const live = livePrices[inst.symbol];
          const isActive = activeSymbol === inst.symbol;
          
          return (
            <button
              key={inst.symbol}
              onClick={() => onSelect(inst)}
              className={cn(
                "w-full p-4 flex items-center justify-between group transition-all border-l-2",
                isActive 
                  ? "bg-[#0055FF]/5 border-l-[#0055FF]" 
                  : "hover:bg-[#F7F7F5] border-l-transparent"
              )}
            >
              <div className="flex flex-col text-left overflow-hidden">
                <span className={cn(
                  "text-[10px] font-bold uppercase tracking-widest truncate",
                  isActive ? "text-[#0055FF]" : "text-[#0A0A0A]"
                )}>
                  {inst.name}
                </span>
                <span className="text-[9px] font-mono text-[#6B7280] uppercase mt-0.5">{inst.symbol}</span>
              </div>
              <div className="text-right flex flex-col shrink-0 ml-2">
                <span className="text-[10px] font-mono font-bold text-[#0A0A0A]">
                  {live?.price ? formatNumber(live.price, { minimumFractionDigits: 2 }) : '---'}
                </span>
                <span className={cn(
                  "text-[9px] font-bold",
                  (live?.percent || 0) >= 0 ? "text-[#16835B]" : "text-[#C43D3D]"
                )}>
                  {live?.percent ? (live.percent > 0 ? '+' : '') + live.percent + '%' : '0.00%'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-4 bg-[#F7F7F5] border-t border-[#E4E4E4] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#16835B] animate-pulse"></div>
          <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-[0.2em]">{t('workspace.market.settlementActive')}</span>
        </div>
      </div>
    </div>
  );
}
