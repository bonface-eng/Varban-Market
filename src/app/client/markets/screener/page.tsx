'use client';

import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Filter, BarChart4, ShieldCheck } from "lucide-react";
import MarketScreener from "@/components/tradingview/MarketScreener";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function ScreenerPage() {
  const { locale } = useTranslation();
  return (
    <AuthedLayout 
      title={c(locale, "screenerTitle")} 
      subtitle={c(locale, "screenerSubtitle")}
    >
      <div className="space-y-6 h-[calc(100dvh-180px)] flex flex-col">
        <div className="p-4 bg-[#35B83A]/5 border border-[#35B83A]/20 flex flex-col md:flex-row items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <Filter className="w-4 h-4 text-[#35B83A]" />
            <div>
              <span className="text-[9px] font-bold text-[#35B83A] uppercase tracking-widest block">{c(locale, "discoveryTools")}</span>
              <p className="text-xs font-bold text-[#172B45] uppercase">{c(locale, "multiAssetFilter")}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-[9px] font-bold text-[#788596] uppercase tracking-widest">
            <div className="flex items-center gap-2"><BarChart4 className="w-3 h-3" /> {c(locale, "technicalSignals")}</div>
            <div className="flex items-center gap-2"><ShieldCheck className="w-3 h-3 text-[#35B83A]" /> {c(locale, "verifiedData")}</div>
          </div>
        </div>

        <div className="flex-grow min-h-0">
          <MarketScreener />
        </div>
        
        <div className="bg-[#172B45] p-3 text-center shrink-0">
          <span className="text-[8px] font-bold text-white uppercase tracking-[0.4em]">
            {c(locale, "screenerFooter")}
          </span>
        </div>
      </div>
    </AuthedLayout>
  );
}
