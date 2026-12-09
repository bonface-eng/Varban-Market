'use client';

import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Calendar as CalendarIcon, Clock, Globe } from "lucide-react";
import EconomicCalendar from "@/components/tradingview/EconomicCalendar";

export default function CalendarPage() {
  return (
    <AuthedLayout 
      title="Economic Calendar" 
      subtitle="Real-time tracking of global fundamental catalysts"
    >
      <div className="space-y-6 h-[calc(100dvh-180px)] flex flex-col">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
          <Card className="p-4 bg-white border-[#DDE8DF] flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-[#E7F7E8] flex items-center justify-center">
              <CalendarIcon className="w-5 h-5 text-[#248F29]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#788596] block">Event cycle</span>
              <p className="text-sm font-semibold text-[#172B45]">Fundamental feed</p>
            </div>
          </Card>
          <Card className="p-4 bg-white border-[#DDE8DF] flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-[#E7F7E8] flex items-center justify-center">
              <Clock className="w-5 h-5 text-[#248F29]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#788596] block">Update frequency</span>
              <p className="text-sm font-semibold text-[#172B45]">Sub-second sync</p>
            </div>
          </Card>
          <Card className="p-4 bg-white border-[#DDE8DF] flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-[#FFFBEB] flex items-center justify-center">
              <Globe className="w-5 h-5 text-[#B45309]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#788596] block">Domain coverage</span>
              <p className="text-sm font-semibold text-[#172B45]">Global G10 + Emerging</p>
            </div>
          </Card>
        </div>

        <div className="flex-grow min-h-0 rounded-xl overflow-hidden bg-white border border-[#DDE8DF]">
          <EconomicCalendar />
        </div>
      </div>
    </AuthedLayout>
  );
}
