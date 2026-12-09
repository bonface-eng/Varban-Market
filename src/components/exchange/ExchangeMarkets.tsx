'use client';

/**
 * @fileOverview Exchange Market Discovery List.
 * Features filters, search, and mini sparkline charts.
 */

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Search, TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { MarketIcon } from '@/components/MarketIcon';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';

const FILTERS = ['Trending', 'Gainers', 'Losers'];

const MARKETS_DATA = [
  { symbol: 'DOGE/USDT', vol: '141.46M', price: '0.07738', change: '+0.26%', trend: [20, 25, 22, 28, 26, 30, 29] },
  { symbol: 'DOGE/BTC', vol: '40.46M', price: '0.00000096', change: '+0.00%', trend: [10, 10, 30, 10, 30, 10, 10] },
  { symbol: 'ADA/USDT', vol: '35.91M', price: '0.2035', change: '-0.54%', trend: [30, 25, 22, 21, 20, 18, 17] },
  { symbol: 'TRX/USDT', vol: '34.71M', price: '0.3283', change: '-0.70%', trend: [25, 24, 23, 22, 21, 20, 19] },
  { symbol: 'XRP/USDT', vol: '33.93M', price: '1.3065', change: '+0.97%', trend: [15, 18, 17, 20, 22, 25, 28] },
];

function Sparkline({ data, color }: { data: number[], color: string }) {
  const width = 80;
  const height = 30;
  const padding = 2;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  const points = data.map((val, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - padding - ((val - min) / range) * (height - 2 * padding);
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function ExchangeMarkets() {
  const { locale } = useTranslation();
  const [activeFilter, setActiveFilter] = useState('Trending');

  return (
    <Card className="bg-white border-[#DDE8DF] p-6 space-y-5 rounded-xl">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#788596]" />
        <input 
          placeholder={c(locale, "searchPairs")}
          className="w-full pl-9 pr-4 py-2.5 bg-[#F7FBF8] border border-[#DDE8DF] rounded-lg text-xs outline-none focus:bg-white focus:border-[#35B83A] transition-colors"
        />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        {FILTERS.map(filter => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={cn(
              "px-4 py-1.5 text-xs font-semibold border transition-colors rounded-lg",
              activeFilter === filter 
                ? "bg-[#E7F7E8] text-[#248F29] border-[#B9E5BC]" 
                : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F7FBF8]"
            )}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Table Headers */}
      <div className="grid grid-cols-12 px-2 text-[11px] font-semibold text-[#788596] border-b border-[#E7EFE8] pb-2.5">
        <div className="col-span-5">{c(locale, "coin")}</div>
        <div className="col-span-4 text-center">24H chart</div>
        <div className="col-span-3 text-right">24H price</div>
      </div>

      {/* Markets List */}
      <div className="divide-y divide-[#E7EFE8]">
        {MARKETS_DATA.map((item) => {
          const isUp = item.change.startsWith('+');
          const isNeutral = item.change === '+0.00%';
          const color = isNeutral ? '#9CA3AF' : isUp ? '#35B83A' : '#DC2626';

          return (
            <div key={item.symbol} className="grid grid-cols-12 py-3.5 px-2 items-center hover:bg-[#F7FBF8] transition-colors cursor-pointer group rounded-lg">
              <div className="col-span-5 flex items-center gap-3">
                <MarketIcon symbol={item.symbol} size="sm" />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[#172B45] block group-hover:text-[#248F29] transition-colors truncate">
                    {item.symbol}
                  </span>
                  <span className="text-[11px] text-[#788596]">
                    Vol {item.vol}
                  </span>
                </div>
              </div>
              
              <div className="col-span-4 flex justify-center">
                <Sparkline data={item.trend} color={color} />
              </div>

              <div className="col-span-3 text-right">
                <div className="text-xs font-mono font-bold text-[#172B45]">{item.price}</div>
                <div className={cn(
                  "text-[10px] font-bold flex items-center justify-end gap-1",
                  isNeutral ? "text-[#9CA3AF]" : isUp ? "text-[#35B83A]" : "text-[#C43D3D]"
                )}>
                  {item.change}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}