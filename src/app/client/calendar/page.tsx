'use client';

import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Calendar as CalendarIcon, Clock, Globe } from "lucide-react";
import EconomicCalendar from "@/components/tradingview/EconomicCalendar";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function CalendarPage() {
  const { locale } = useTranslation();
  return (
    <AuthedLayout 
      title={c(locale, "calendarTitle")} 
      subtitle={c(locale, "calendarSubtitle")}
    >
      <div className="space-y-6 h-[calc(100dvh-180px)] flex flex-col">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
          <Card className="p-4 bg-white border-[#E4E4E4] flex items-center gap-4">
            <div className="w-10 h-10 bg-[#F7F7F5] flex items-center justify-center">
              <CalendarIcon className="w-5 h-5 text-[#0055FF]" />
            </div>
            <div>
              <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-widest block">{c(locale, "eventCycle")}</span>
              <p className="text-[10px] font-bold text-[#0A0A0A] uppercase">{c(locale, "eventFeed")}</p>
            </div>
          </Card>
          <Card className="p-4 bg-white border-[#E4E4E4] flex items-center gap-4">
            <div className="w-10 h-10 bg-[#F7F7F5] flex items-center justify-center">
              <Clock className="w-5 h-5 text-[#16835B]" />
            </div>
            <div>
              <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-widest block">{c(locale, "updateFrequency")}</span>
              <p className="text-[10px] font-bold text-[#0A0A0A] uppercase">{c(locale, "nearInstant")}</p>
            </div>
          </Card>
          <Card className="p-4 bg-white border-[#E4E4E4] flex items-center gap-4">
            <div className="w-10 h-10 bg-[#F7F7F5] flex items-center justify-center">
              <Globe className="w-5 h-5 text-[#C9A227]" />
            </div>
            <div>
              <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-widest block">{c(locale, "domainCoverage")}</span>
              <p className="text-[10px] font-bold text-[#0A0A0A] uppercase">{c(locale, "globalMarkets")}</p>
            </div>
          </Card>
        </div>

        <div className="flex-grow min-h-0 bg-white border border-[#E4E4E4]">
          <EconomicCalendar />
        </div>
      </div>
    </AuthedLayout>
  );
}
