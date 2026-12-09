'use client';

/**
 * @fileOverview Institutional Ledger & Position Manager.
 * Hardened with defensive null-guards for numeric formatting.
 */

import React, { useState, useEffect } from 'react';
import { cn } from '@/app/lib/utils';
import { Activity, Clock, XCircle, ShieldCheck, Timer } from 'lucide-react';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';

interface PortfolioManagerProps {
  positions: any[];
  orders: any[];
  history: any[];
  loading?: boolean;
  onClosePosition?: (id: string) => void;
  onCancelOrder?: (id: string) => void;
  isDark?: boolean;
}

type Tab = 'POSITIONS' | 'HISTORY';

export default function PortfolioManager({ positions, history, loading, onClosePosition, isDark = false }: PortfolioManagerProps) {
  const { formatNumber, locale, formatDate } = useTranslation();
  const [activeTab, setActiveTab] = useState<Tab>('POSITIONS');
  const [auditId, setAuditId] = useState<string>("");

  useEffect(() => {
    setAuditId(Math.random().toString(36).substring(7).toUpperCase());
  }, []);

  const tabs = [
    { id: 'POSITIONS', label: `${c(locale, 'yourContracts')} (${positions?.length || 0})`, icon: Activity },
    { id: 'HISTORY', label: c(locale, 'historyTitle'), icon: Clock }
  ];

  const bgColor = isDark ? "bg-[#172B45]" : "bg-white";
  const borderColor = isDark ? "border-white/10" : "border-[#DDE8DF]";
  const headerBg = isDark ? "bg-[#0D0D0D]" : "bg-[#F0F8F2]";
  const textColor = isDark ? "text-white" : "text-[#172B45]";
  const mutedText = isDark ? "text-white/40" : "text-[#788596]";

  return (
    <div className={cn("h-full flex flex-col border-t overflow-hidden", bgColor, borderColor)}>
      <div className={cn("flex border-b shrink-0 sticky top-0 z-20 overflow-x-auto no-scrollbar", headerBg, borderColor)}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={cn(
              "px-8 py-3.5 text-[9px] font-bold uppercase tracking-widest flex items-center gap-2 border-r transition-all whitespace-nowrap",
              borderColor,
              activeTab === tab.id 
                ? (isDark ? "bg-[#172B45] text-[#2D7D34] border-b-2 border-b-[#2D7D34]" : "bg-white text-[#2D7D34] border-b-2 border-b-[#2D7D34]") 
                : (isDark ? "text-white/40 hover:bg-white/5" : "text-[#788596] hover:bg-[#F0F0F0]")
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-grow overflow-auto no-scrollbar">
        {activeTab === 'POSITIONS' && (
          <div className="min-w-[1100px]">
            <table className="w-full text-left border-collapse">
              <thead className={cn("border-b sticky top-0 z-10 shadow-sm", isDark ? "bg-[#172B45]" : "bg-white", borderColor)}>
                <tr className="text-[8px] font-bold uppercase tracking-widest text-[#788596]">
                  <th className="p-4">Opened</th>
                  <th className="p-4">{c(locale, "historyReference")}</th>
                  <th className="p-4">{c(locale, "historyInstrument")}</th>
                  <th className="p-4">{c(locale, "historySide")}</th>
                  <th className="p-4 text-right">{c(locale, "entryPrice")}</th>
                  <th className="p-4 text-right">{c(locale, "currentPrice")}</th>
                  <th className="p-4 text-right">{c(locale, "historyStake")}</th>
                  <th className="p-4 text-right">{c(locale, "potentialPayout")}</th>
                  <th className="p-4 text-right">{c(locale, "remaining")}</th>
                  <th className="p-4 text-center">{c(locale, "status")}</th>
                </tr>
              </thead>
              <tbody className={cn("divide-y text-[10px] font-mono", borderColor, isDark ? "divide-white/5" : "divide-[#F0F8F2]")}>
                {(!positions || positions.length === 0) ? (
                  <tr>
                    <td colSpan={10} className="p-16 text-center">
                      <div className="flex flex-col items-center justify-center space-y-3 opacity-30 grayscale">
                        <Activity className="w-10 h-10" />
                        <span className="text-[10px] font-bold uppercase tracking-[0.3em]">{c(locale, "registryClear")}</span>
                      </div>
                    </td>
                  </tr>
                ) : positions.map(pos => (
                  <tr key={pos.id} className={cn("transition-colors", isDark ? "hover:bg-white/5" : "hover:bg-[#F0F8F2]")}>
                    <td className={cn("p-4 whitespace-nowrap", mutedText)}>
                      {pos.timestamp || pos.openedAt ? formatDate(new Date(pos.timestamp || pos.openedAt)) : '---'}
                    </td>
                    <td className={cn("p-4 font-bold uppercase", mutedText)}>{(pos.id || "").slice(0, 8)}</td>
                    <td className={cn("p-4 font-bold", textColor)}>{pos.instrument || '---'}</td>
                    <td className="p-4">
                      <span className={cn(
                        "px-2 py-0.5 border text-[9px] font-bold uppercase rounded-sm",
                        (pos.vector || "").includes('Rise') || pos.vector === 'BUY' ? "border-[#2D7D34] text-[#2D7D34] bg-[#2D7D34]/5" : "border-[#C43D3D] text-[#C43D3D] bg-[#C43D3D]/5"
                      )}>
                        {pos.vector ? c(locale, pos.vector === 'CALL' || pos.vector === 'BUY' || pos.vector.includes('Rise') ? 'call' : 'put') : '---'}
                      </span>
                    </td>
                    <td className={cn("p-4 text-right", mutedText)}>${(pos.entryPrice ?? 0).toFixed(2)}</td>
                    <td className={cn("p-4 text-right font-bold", textColor)}>${(pos.currentPrice ?? pos.entryPrice ?? 0).toFixed(2)}</td>
                    <td className={cn("p-4 text-right font-bold", textColor)}>${(pos.stake ?? 0).toFixed(2)}</td>
                    <td className="p-4 text-right font-bold text-[#2D7D34]">${(pos.payout ?? 0).toFixed(2)}</td>
                    <td className="p-4 text-right">
                       <div className="flex items-center justify-end gap-1.5 text-[#2D7D34] font-bold">
                          <Timer className="w-3 h-3" />
                          <span>{pos.remaining || '---'}</span>
                       </div>
                    </td>
                    <td className="p-4 text-center">
                      <button aria-label={c(locale, "closeTrade")} title={c(locale, "closeTrade")} onClick={() => onClosePosition?.(pos.id)} className="p-2 border border-[#DDE8DF] bg-white hover:bg-[#F0F8F2] text-[#C43D3D] transition-all rounded-lg">
                        <XCircle className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'HISTORY' && (
           <div className="min-w-[1000px]">
             <table className="w-full text-left border-collapse">
               <thead className={cn("border-b sticky top-0 z-10 shadow-sm", isDark ? "bg-[#172B45]" : "bg-white", borderColor)}>
                 <tr className="text-[8px] font-bold uppercase tracking-widest text-[#788596]">
                   <th className="p-4">Settled At</th>
                   <th className="p-4">{c(locale, "instrument")}</th>
                   <th className="p-4">{c(locale, "historySide")}</th>
                   <th className="p-4 text-right">{c(locale, "entry")}</th>
                   <th className="p-4 text-right">{c(locale, "exit")}</th>
                   <th className="p-4 text-right">{c(locale, "netPL")}</th>
                   <th className="p-4 text-center">{c(locale, "historyReference")}</th>
                 </tr>
               </thead>
               <tbody className={cn("divide-y text-[10px] font-mono", borderColor, isDark ? "divide-white/5" : "divide-[#F0F8F2]")}>
                 {(!history || history.length === 0) ? (
                   <tr><td colSpan={7} className="p-16 text-center font-bold uppercase tracking-widest opacity-20">{c(locale, "archiveEmpty")}</td></tr>
                 ) : history.map(h => (
                   <tr key={h.id} className={cn("transition-colors", isDark ? "hover:bg-white/5" : "hover:bg-[#F0F8F2]")}>
                     <td className={cn("p-4", mutedText)}>{h.timestamp ? new Date(h.timestamp).toLocaleString() : "---"}</td>
                     <td className={cn("p-4 font-bold", textColor)}>{h.instrument || '---'}</td>
                     <td className={cn("p-4 uppercase font-bold", textColor)}>{h.vector || '---'}</td>
                     <td className={cn("p-4 text-right", mutedText)}>${(h.entryPrice ?? 0).toFixed(2)}</td>
                     <td className={cn("p-4 text-right", mutedText)}>${(h.exitPrice ?? h.entryPrice ?? 0).toFixed(2)}</td>
                     <td className={cn("p-4 text-right font-bold", (h.pnl ?? 0) >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]")}>
                       {h.pnl >= 0 ? '+' : ''}${(h.pnl ?? 0).toFixed(2)}
                     </td>
                     <td className={cn("p-4 text-center uppercase", mutedText)}>{(h.id || "").slice(0, 8)}</td>
                   </tr>
                 ))}
               </tbody>
             </table>
           </div>
        )}
      </div>
      
      {/* FOOTER BAR */}
      <div className={cn("h-8 border-t flex items-center px-4 shrink-0 justify-between", headerBg, borderColor)}>
         <div className="flex items-center gap-4 text-[8px] font-bold uppercase tracking-widest text-[#788596]">
            <div className="flex items-center gap-1.5">
               <ShieldCheck className="w-3 h-3 text-[#2D7D34]" />
               <span>{c(locale, "authorityVerified")}</span>
            </div>
         </div>
         <span className="text-[8px] font-mono text-[#788596] uppercase">AUDIT-{auditId || "---"}</span>
      </div>
    </div>
  );
}
