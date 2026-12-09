'use client';

import AuthedLayout from "@/components/layout/AdaptiveLayout";
import { Card } from "@/components/ui/card";
import { Filter, BarChart4, ShieldCheck } from "lucide-react";
import MarketScreener from "@/components/tradingview/MarketScreener";

export default function ScreenerPage() {
  return (
    <AuthedLayout 
      title="Market Screener" 
      subtitle="Advanced technical filtering and instrument discovery"
    >
      <div className="space-y-6 h-[calc(100dvh-180px)] flex flex-col">
        <div className="p-4 bg-[#35B83A]/5 border border-[#35B83A]/20 flex flex-col md:flex-row items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <Filter className="w-4 h-4 text-[#35B83A]" />
            <div>
              <span className="text-[9px] font-bold text-[#35B83A] uppercase tracking-widest block">Discovery Node</span>
              <p className="text-xs font-bold text-[#172B45] uppercase">Multi-Asset Technical Filtering</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-[9px] font-bold text-[#788596] uppercase tracking-widest">
            <div className="flex items-center gap-2"><BarChart4 className="w-3 h-3" /> RSI & MACD Signals</div>
            <div className="flex items-center gap-2"><ShieldCheck className="w-3 h-3 text-[#35B83A]" /> Verified Feeds</div>
          </div>
        </div>

        <div className="flex-grow min-h-0">
          <MarketScreener />
        </div>
        
        <div className="bg-[#172B45] p-3 text-center shrink-0">
          <span className="text-[8px] font-bold text-white uppercase tracking-[0.4em]">
            Institutional Analysis Suite &bull; Varban Markets
          </span>
        </div>
      </div>
    </AuthedLayout>
  );
}
