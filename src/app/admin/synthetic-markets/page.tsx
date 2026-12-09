'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Admin: Synthetic Market Controller.
 * Manages volatility, house margin, and execution parameters for proprietary indices.
 */

import React, { useState } from 'react';
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { 
  Power
} from "lucide-react";
import { DEFAULT_SYNTHETIC_CONFIGS, SyntheticConfig } from "@/app/lib/synthetic/engine";
import { cn } from "@/app/lib/utils";

export default function AdminSyntheticMarkets() {
  const [configs, setConfigs] = useState<Record<string, SyntheticConfig>>(DEFAULT_SYNTHETIC_CONFIGS);




  return (
    <AuthedLayout 
      title="Synthetic Markets" 
      subtitle="Root authority for proprietary index algorithms"
    >
      <div className="space-y-6 pb-20">
        <div role="status" className="border border-[#C9A227]/40 bg-[#C9A227]/5 p-4 text-xs leading-5 text-[#788596]"><strong className="block text-[#172B45]">Configuration is read-only.</strong> These values are local defaults, not persisted server configuration. Deployment and restart actions are disabled until a versioned server-side configuration, audit trail and independent approval workflow are implemented.</div>
        <div className="grid grid-cols-1 gap-6">
          {Object.values(configs).map((cfg) => (
            <Card key={cfg.symbol} className="bg-white border-[#DDE8DF] p-8 shadow-sm flex flex-col lg:flex-row gap-12">
              <div className="lg:w-1/4 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#172B45] text-white flex items-center justify-center font-bold text-sm">
                    {cfg.symbol}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold uppercase tracking-tight">{cfg.symbol} Index</h3>
                    <span className="text-[9px] font-bold text-[#788596] uppercase tracking-widest">Read-only Configuration Preview</span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-[#F0F8F2] border border-[#DDE8DF]">
                   <span className="text-[10px] font-bold uppercase text-[#172B45]">Trade Node</span>
                   <button 
                    disabled aria-label="Trading node control unavailable until server configuration is implemented"
                    className={cn(
                      "p-1.5 border transition-all",
                      cfg.allowTrades ? "bg-[#35B83A] text-white border-[#35B83A]" : "bg-[#788596] text-white border-[#788596]"
                    )}
                   >
                     <Power className="w-3.5 h-3.5" />
                   </button>
                </div>
              </div>

              <div className="flex-grow grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-4">
                  <div>
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">Volatility (1-300)</label>
                    <input 
                      type="number" 
                      value={cfg.volatility}
                      disabled
                      className="w-full p-2.5 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-mono font-bold outline-none focus:border-[#35B83A]" 
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">Trend (% per hr)</label>
                    <input 
                      type="number" 
                      step="0.1"
                      value={cfg.driftPerHour}
                      disabled
                      className="w-full p-2.5 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-mono font-bold outline-none focus:border-[#35B83A]" 
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">House Margin (%)</label>
                    <input 
                      type="number" 
                      value={cfg.houseMargin}
                      disabled
                      className="w-full p-2.5 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-mono font-bold outline-none focus:border-[#35B83A]" 
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">Tick Speed (ms)</label>
                    <AppSelect 
                      value={cfg.tickMs}
                      disabled
                      className="w-full p-2.5 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value={500}>500ms (High Speed)</option>
                      <option value={1000}>1000ms (Standard)</option>
                      <option value={2000}>2000ms (Stable)</option>
                    </AppSelect>
                  </div>
                </div>

                <div className="flex flex-col justify-end gap-3">
                  <div className="border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-[10px] leading-5 text-[#788596]">No live deployment endpoint is connected. Changes cannot be saved or applied from this page.</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AuthedLayout>
  );
}
