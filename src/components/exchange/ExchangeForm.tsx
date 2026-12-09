'use client';

/**
 * @fileOverview High-fidelity Buy/Sell Exchange Form.
 * Matches the reference design with asset tabs and percentage buttons.
 */

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { ChevronDown, ArrowUpDown, Info, Check } from 'lucide-react';
import { MarketIcon } from '@/components/MarketIcon';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';

const BASE_ASSETS = ['ETH', 'BTC', 'USDC', 'USDT'];
const PERCENTAGES = ['25%', '50%', '75%', '100%'];

export default function ExchangeForm() {
  const { locale } = useTranslation();
  const [activeBase, setActiveBase] = useState('ETH');
  const [amount, setAmount] = useState('');
  const [isSwapped, setIsSwapped] = useState(false);

  return (
    <Card className="bg-white border-[#DDE8DF] p-6 space-y-5 rounded-xl">
      {/* Top Asset Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {BASE_ASSETS.map(asset => (
          <button
            key={asset}
            onClick={() => setActiveBase(asset)}
            className={cn(
              "px-4 py-1.5 text-xs font-semibold border transition-colors rounded-lg",
              activeBase === asset 
                ? "bg-[#E7F7E8] text-[#248F29] border-[#B9E5BC]" 
                : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F7FBF8]"
            )}
          >
            {asset}
          </button>
        ))}
      </div>

      {/* Pair Selector Block */}
      <div className="p-4 bg-[#F7FBF8] border border-[#DDE8DF] rounded-xl flex items-center justify-between group cursor-pointer hover:border-[#35B83A] transition-colors">
        <div className="flex items-center gap-3.5">
          <MarketIcon symbol="LTC/ETH" size="md" className="bg-white border border-[#DDE8DF]" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#172B45]">LTC/ETH</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#788596]" />
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-xs font-mono font-semibold text-[#788596]">0.02420</span>
              <span className="text-[11px] font-semibold text-[#DC2626]">(0.41%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Input Module */}
      <div className="space-y-3.5">
        {/* Balance Indicator */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <MarketIcon symbol={activeBase} size="sm" />
            <span className="text-xs font-medium text-[#788596]">
              {activeBase} Spot balance
            </span>
          </div>
          <span className="text-xs font-mono font-semibold text-[#172B45]">0.00000000</span>
        </div>

        {/* Main Input Field */}
        <div className="relative group">
          <div className="flex items-center justify-between p-4 bg-white border border-[#DDE8DF] rounded-xl group-focus-within:border-[#35B83A] transition-colors">
            <input 
              type="number" 
              placeholder={c(locale, "amountPlaceholder")}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="bg-transparent text-xl font-bold text-[#172B45] placeholder:text-[#CBD5E1] outline-none w-full"
            />
            <div className="flex items-center gap-2 pl-4 border-l border-[#E7EFE8]">
              <span className="text-sm font-semibold text-[#172B45]">
                {isSwapped ? 'LTC' : activeBase}
              </span>
              <button 
                onClick={() => setIsSwapped(!isSwapped)}
                className="p-1.5 hover:bg-[#F0F8F2] transition-colors rounded-lg"
              >
                <ArrowUpDown className="w-4 h-4 text-[#788596]" />
              </button>
            </div>
          </div>
        </div>

        {/* Approximation Label */}
        <div className="px-1">
           <span className="text-xs text-[#788596]">
             ≈ 0.000 LTC
           </span>
        </div>

        {/* Quick Percentages */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          {PERCENTAGES.map(pct => (
            <button
              key={pct}
              className="h-9 rounded-lg border border-[#DDE8DF] text-xs font-medium text-[#788596] transition-colors hover:border-[#35B83A] hover:bg-[#F2FAF3] hover:text-[#248F29]"
            >
              {pct}
            </button>
          ))}
        </div>
      </div>

      {/* Main Action Button */}
      <div className="pt-2">
        <button className="h-11 w-full rounded-lg border border-[#35B83A] bg-[#35B83A] text-xs font-semibold text-white transition-colors hover:border-[#2CA331] hover:bg-[#2CA331]">
          Buy
        </button>
      </div>

      <div className="pt-1 text-center">
         <p className="text-[11px] text-[#788596] flex items-center justify-center gap-1.5">
           <Info className="w-3.5 h-3.5 text-[#35B83A]" />
           Instant Settlement Protocol v2.0
         </p>
      </div>
    </Card>
  );
}