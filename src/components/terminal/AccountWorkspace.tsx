'use client';

/**
 * @fileOverview Institutional Bottom Workspace.
 * Consolidated account summary, positions, and order history ledger.
 * White theme conversion.
 */

import React, { useState } from 'react';
import { cn } from '@/app/lib/utils';
import { 
  Activity, 
  Clock, 
  FileText, 
  Bell, 
  BarChart2, 
  ArrowUpRight, 
  ArrowDownLeft,
  XCircle,
  Database,
  ShieldCheck
} from 'lucide-react';
import { useTranslation } from '@/app/lib/i18n-context';

interface AccountWorkspaceProps {
  positions: any[];
  orders: any[];
  history: any[];
  profile: any;
  onClosePosition: (id: string) => void;
}

type Tab = 'POSITIONS' | 'ORDERS' | 'HISTORY' | 'SUMMARY' | 'LOG';

export default function AccountWorkspace({ 
  positions, 
  orders, 
  history, 
  profile, 
  onClosePosition 
}: AccountWorkspaceProps) {
  const { formatNumber } = useTranslation();
  const [activeTab, setActiveTab] = useState<Tab>('POSITIONS');

  const tabs = [
    { id: 'POSITIONS', label: 'Positions', icon: Activity, count: positions.length },
    { id: 'ORDERS', label: 'Orders', icon: FileText, count: orders.length },
    { id: 'HISTORY', label: 'History', icon: Clock, count: history.length },
    { id: 'SUMMARY', label: 'Summary', icon: BarChart2 },
    { id: 'LOG', label: 'Journal', icon: Database }
  ];

  const metrics = [
    { label: 'Balance', value: profile?.balance || 0, color: 'text-[#172B45]' },
    { label: 'Margin', value: 0, color: 'text-[#788596]' },
    { label: 'Free Margin', value: profile?.balance || 0, color: 'text-[#2D7D34]' },
    { label: 'Margin Level', value: 'NaN%', color: 'text-[#788596]' },
    { label: 'Equity', value: profile?.balance || 0, color: 'text-[#172B45]' },
    { label: 'Unrealized P/L', value: 0, color: 'text-[#2D7D34]' },
    { label: 'Credit', value: 0, color: 'text-[#788596]' },
    { label: 'Bonus', value: 0, color: 'text-[#2D7D34]' }
  ];

  return (
    <div className="h-full flex flex-col bg-white border-t border-[#DDE8DF] overflow-hidden">
      {/* ACCOUNT HEADER */}
      <div className="h-10 border-b border-[#DDE8DF] bg-[#F0F8F2] flex items-center px-4 justify-between shrink-0">
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2">
            <div className="w-5 h-5 bg-white border border-[#DDE8DF] flex items-center justify-center rounded-sm shadow-sm">
              <ShieldCheck className="w-3 h-3 text-[#2D7D34]" />
            </div>
            <span className="text-[10px] font-bold text-[#172B45] uppercase tracking-widest">Varban Markets Ltd</span>
          </div>
          <div className="h-4 w-px bg-[#DDE8DF]"></div>
          <div className="flex items-center space-x-3 text-[10px] font-mono font-bold uppercase tracking-tight text-[#788596]">
            <span>Live-{profile?.id?.slice(0, 10) || '000000'}</span>
            <span className="text-[#172B45]">USD</span>
          </div>
        </div>

        {/* SUMMARY STRIP */}
        <div className="hidden lg:flex items-center space-x-8 overflow-hidden">
          {metrics.map((m, i) => (
            <div key={i} className="flex flex-col text-right">
              <span className="text-[7px] font-bold text-[#788596] uppercase tracking-widest whitespace-nowrap">{m.label}</span>
              <span className={cn("text-[10px] font-mono font-bold leading-tight", m.color)}>
                {typeof m.value === 'number' ? formatNumber(m.value, { minimumFractionDigits: 2 }) : m.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex border-b border-[#DDE8DF] bg-white shrink-0 overflow-x-auto no-scrollbar">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={cn(
              "px-6 py-3 text-[9px] font-bold uppercase tracking-widest flex items-center gap-2 border-r border-[#DDE8DF] transition-all whitespace-nowrap",
              activeTab === tab.id ? "bg-[#F0F8F2] text-[#2D7D34] border-b-2 border-b-[#2D7D34]" : "text-[#788596] hover:bg-[#F0F8F2]"
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            {tab.count !== undefined && <span className="opacity-40 ml-1">({tab.count})</span>}
          </button>
        ))}
      </div>

      {/* TABLE WORKSPACE */}
      <div className="flex-grow overflow-auto no-scrollbar bg-white">
        {activeTab === 'POSITIONS' && (
          <div className="min-w-[1200px]">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F0F8F2] border-b border-[#DDE8DF] sticky top-0 z-10 shadow-sm">
                <tr className="text-[8px] font-bold text-[#788596] uppercase tracking-widest">
                  <th className="p-3">Market</th>
                  <th className="p-3">Side</th>
                  <th className="p-3 text-right">Qty</th>
                  <th className="p-3 text-right">Avg. Fill</th>
                  <th className="p-3 text-right">TP</th>
                  <th className="p-3 text-right">SL</th>
                  <th className="p-3 text-right">Current</th>
                  <th className="p-3 text-right">Commission</th>
                  <th className="p-3 text-right">Swap</th>
                  <th className="p-3 text-right">Floating P/L</th>
                  <th className="p-3 text-center">ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE8DF] text-[10px] font-mono text-[#172B45]">
                {positions.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="p-12 text-center">
                      <div className="flex flex-col items-center justify-center space-y-2 opacity-30 grayscale">
                         <Activity className="w-8 h-8" />
                         <span className="text-[9px] font-bold uppercase tracking-[0.2em]">No active market exposure</span>
                      </div>
                    </td>
                  </tr>
                ) : positions.map(pos => (
                  <tr key={pos.id} className="hover:bg-[#F0F8F2] transition-colors">
                    <td className="p-3 font-bold text-[#172B45]">{pos.instrument}</td>
                    <td className="p-3">
                      <span className={cn(
                        "px-1.5 py-0.5 border text-[8px] font-bold uppercase rounded-sm",
                        pos.vector === 'BUY' ? "border-[#2D7D34] text-[#2D7D34] bg-[#2D7D34]/5" : "border-[#C43D3D] text-[#C43D3D] bg-[#C43D3D]/5"
                      )}>
                        {pos.vector}
                      </span>
                    </td>
                    <td className="p-3 text-right">1.00</td>
                    <td className="p-3 text-right text-[#788596]">{pos.entryPrice.toFixed(2)}</td>
                    <td className="p-3 text-right text-[#2D7D34]">{pos.tp || '0.00'}</td>
                    <td className="p-3 text-right text-[#C43D3D]">{pos.sl || '0.00'}</td>
                    <td className="p-3 text-right font-bold">{(pos.currentPrice ?? pos.entryPrice).toFixed(2)}</td>
                    <td className="p-3 text-right text-[#788596]">$0.00</td>
                    <td className="p-3 text-right text-[#788596]">$0.00</td>
                    <td className={cn("p-3 text-right font-bold", (pos.floating ?? 0) >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]")}>
                      {(pos.floating ?? 0) >= 0 ? '+' : ''}{pos.floating.toFixed(2)}
                    </td>
                    <td className="p-3 text-center text-[#788596]">{pos.id.slice(0, 10).toUpperCase()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'HISTORY' && (
          <div className="min-w-[1000px]">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F0F8F2] border-b border-[#DDE8DF] sticky top-0 z-10 shadow-sm">
                <tr className="text-[8px] font-bold text-[#788596] uppercase tracking-widest">
                  <th className="p-3">Time</th>
                  <th className="p-3">Market</th>
                  <th className="p-3">Type</th>
                  <th className="p-3 text-right">Entry</th>
                  <th className="p-3 text-right">Exit</th>
                  <th className="p-3 text-right">Net Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE8DF] text-[10px] font-mono text-[#172B45]">
                {history.length === 0 ? (
                  <tr><td colSpan={6} className="p-12 text-center text-[#788596] uppercase font-bold tracking-widest opacity-30">Registry clear.</td></tr>
                ) : history.map(h => (
                  <tr key={h.id} className="hover:bg-[#F0F8F2] transition-colors">
                    <td className="p-3 text-[#788596]">{new Date(h.timestamp).toLocaleTimeString()}</td>
                    <td className="p-3 font-bold">{h.instrument}</td>
                    <td className="p-3 uppercase">{h.vector}</td>
                    <td className="p-3 text-right">{h.entryPrice.toFixed(2)}</td>
                    <td className="p-3 text-right">{(h.exitPrice ?? h.entryPrice).toFixed(2)}</td>
                    <td className={cn("p-3 text-right font-bold", h.pnl >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]")}>
                      {h.pnl >= 0 ? '+' : ''}{h.pnl.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      {/* FOOTER BAR */}
      <div className="h-6 border-t border-[#DDE8DF] bg-[#F0F8F2] flex items-center px-4 shrink-0 text-[8px] font-bold uppercase text-[#788596] tracking-widest">
         <span>Audit Hash: {Math.random().toString(36).substring(7).toUpperCase()}</span>
      </div>
    </div>
  );
}
