'use client';

import React from 'react';
import { Check, AlertCircle, Info, ShieldCheck, Zap } from 'lucide-react';
import { cn } from '@/app/lib/utils';

export interface ReadinessItem {
  id: string;
  label: string;
  status: 'ready' | 'missing' | 'error';
  message?: string;
}

interface TradeReadinessChecklistProps {
  items: ReadinessItem[];
  title?: string;
  className?: string;
}

export default function TradeReadinessChecklist({ items, title = "Order Requirements", className }: TradeReadinessChecklistProps) {
  const readyCount = items.filter(i => i.status === 'ready').length;
  const allReady = readyCount === items.length;

  return (
    <div className={cn("space-y-3 animate-in fade-in slide-in-from-top-2 duration-300", className)}>
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <ShieldCheck className={cn("w-3.5 h-3.5", allReady ? "text-[#2D7D34]" : "text-[#788596]")} />
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#172B45]">{title}</span>
        </div>
        <span className="text-[9px] font-mono font-bold text-[#788596]">
          {readyCount}/{items.length} VERIFIED
        </span>
      </div>

      <div className="bg-[#F0F8F2] border border-[#DDE8DF] rounded-xl overflow-hidden divide-y divide-[#DDE8DF]/50">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-3 p-3 transition-colors">
            <div className="shrink-0 mt-0.5">
              {item.status === 'ready' ? (
                <div className="w-4 h-4 rounded-full bg-[#2D7D34]/10 flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-[#2D7D34]" strokeWidth={3} />
                </div>
              ) : item.status === 'error' ? (
                <div className="w-4 h-4 rounded-full bg-[#C43D3D]/10 flex items-center justify-center">
                  <AlertCircle className="w-2.5 h-2.5 text-[#C43D3D]" strokeWidth={3} />
                </div>
              ) : (
                <div className="w-4 h-4 rounded-full bg-[#788596]/10 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#788596]/40" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className={cn(
                "text-[10px] font-bold uppercase tracking-tight leading-none",
                item.status === 'ready' ? "text-[#172B45]" : "text-[#788596]"
              )}>
                {item.label}
              </p>
              {item.message && item.status !== 'ready' && (
                <p className="text-[9px] text-[#788596] font-medium leading-relaxed">
                  {item.message}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {allReady && (
        <div className="flex items-center gap-2 p-2 bg-[#2D7D34]/5 border border-[#2D7D34]/20 rounded-lg justify-center">
          <Zap className="w-3 h-3 text-[#2D7D34]" />
          <span className="text-[9px] font-bold uppercase text-[#2D7D34] tracking-widest">
            Handshake Ready • Zero Blockers
          </span>
        </div>
      )}
    </div>
  );
}
