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
                activeType === 'crypto' ? "bg-[#191719] text-white border-[#191719]" : "bg-white text-[#777477] border-[#E7E3E0] hover:bg-[#F8F4EF]"
              )}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{c(locale, "digitalAssets")}</span>
            </button>
            <button
              onClick={() => setActiveType('forex')}
              className={cn(
                "px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest border transition-all flex items-center gap-2",
                activeType === 'forex' ? "bg-[#191719] text-white border-[#191719]" : "bg-white text-[#777477] border-[#E7E3E0] hover:bg-[#F8F4EF]"
              )}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{c(locale, "currencyPairs")}</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 text-[10px] font-bold text-[#777477] uppercase tracking-widest">
            <Info className="w-3.5 h-3.5 text-[#F36B0B]" />
            <span>{c(locale, "liveVolatility")}</span>
          </div>
        </div>

        <div className="flex-grow min-h-0">
          <MarketHeatmap type={activeType} key={activeType} />
        </div>

        <div className="p-3 bg-[#F8F4EF] border border-[#E7E3E0] flex items-center gap-3 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#F36B0B] animate-pulse"></span>
          <p className="text-[9px] text-[#777477] uppercase font-bold tracking-widest">
            {c(locale, "heatmapNote")}
          </p>
        </div>
      </div>
    </AuthedLayout>
  );
}
