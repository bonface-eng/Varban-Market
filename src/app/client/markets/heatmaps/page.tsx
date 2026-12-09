'use client';

import { useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Coins, Globe, Info } from "lucide-react";
import MarketHeatmap from "@/components/tradingview/MarketHeatmap";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function HeatmapsPage() {
  const { locale } = useTranslation();
  const [activeType, setActiveType] = useState<'crypto' | 'forex'>('crypto');

  return (
    <AuthedLayout 
      title={c(locale, "heatmapsTitle")} 
      subtitle={c(locale, "heatmapsSubtitle")}
    >
      <div className="space-y-6 h-[calc(100dvh-180px)] flex flex-col">
        <div className="flex items-center justify-between gap-4 shrink-0">
          <div className="flex gap-2">
            <button 
              onClick={() => setActiveType('crypto')}
              className={cn(
                "px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest border transition-all flex items-center gap-2",
                activeType === 'crypto' ? "bg-[#172B45] text-white border-[#172B45]" : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F0F8F2]"
              )}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{c(locale, "digitalAssets")}</span>
            </button>
            <button 
              onClick={() => setActiveType('forex')}
              className={cn(
                "px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest border transition-all flex items-center gap-2",
                activeType === 'forex' ? "bg-[#172B45] text-white border-[#172B45]" : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F0F8F2]"
              )}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{c(locale, "currencyPairs")}</span>
            </button>
          </div>
          
          <div className="hidden md:flex items-center gap-2 text-[10px] font-bold text-[#788596] uppercase tracking-widest">
            <Info className="w-3.5 h-3.5 text-[#35B83A]" />
            <span>{c(locale, "liveVolatility")}</span>
          </div>
        </div>

        <div className="flex-grow min-h-0">
          <MarketHeatmap type={activeType} key={activeType} />
        </div>
        
        <div className="p-3 bg-[#F0F8F2] border border-[#DDE8DF] flex items-center gap-3 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#35B83A] animate-pulse"></span>
          <p className="text-[9px] text-[#788596] uppercase font-bold tracking-widest">
            {c(locale, "heatmapNote")}
          </p>
        </div>
      </div>
    </AuthedLayout>
  );
}
