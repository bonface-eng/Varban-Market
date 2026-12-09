'use client';

/**
 * @fileOverview Admin Market Control Center.
 * Provides granular control over instrument availability and global feed status.
 * Optimized for institutional oversight with a clean white design.
 */

import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Database, ShieldCheck, Power, AlertTriangle, Search } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { AVAILABLE_INSTRUMENTS, Instrument } from "@/app/lib/instruments";
import { useEffect, useState } from "react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { cn } from "@/app/lib/utils";

export default function MarketControl() {
  const { t, formatNumber } = useTranslation();
  const { user } = useUser();
  const [instruments, setInstruments] = useState<Instrument[]>(AVAILABLE_INSTRUMENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [globalHalt, setGlobalHalt] = useState(false);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [savingSymbol, setSavingSymbol] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!user) return;
    (async () => {
      try {
        const response = await authFetch(user, "/api/admin/markets", { method: "GET", cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load market controls.");
        if (!active) return;
        setGlobalHalt(result.globalHalt === true);
        setMaintenanceMode(result.maintenanceMode === true);
        setInstruments(current => current.map(inst => ({
          ...inst,
          status: result.instrumentStatuses?.[inst.symbol] || inst.status,
        })));
      } catch (error) {
        if (active) setActionMessage(error instanceof Error ? error.message : "Could not load market controls.");
      }
    })();
    return () => { active = false; };
  }, [user]);

  const toggleStatus = async (symbol: string) => {
    if (!user || savingSymbol) return;
    const current = instruments.find(inst => inst.symbol === symbol);
    if (!current) return;
    const nextStatus = current.status === "Open" ? "Closed" : "Open";
    setSavingSymbol(symbol);
    setActionMessage("");
    try {
      const response = await authFetch(user, "/api/admin/markets", {
        method: "POST",
        body: JSON.stringify({ action: "instrument", symbol, status: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save instrument status.");
      setInstruments(prev => prev.map(inst => inst.symbol === symbol ? { ...inst, status: nextStatus } : inst));
      setActionMessage(`${symbol} status updated to ${nextStatus}.`);
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : "Could not save instrument status.");
    } finally {
      setSavingSymbol(null);
    }
  };

  const toggleGlobalHalt = async () => {
    if (!user || savingSymbol) return;
    const halted = !globalHalt;
    setSavingSymbol("__global__");
    setActionMessage("");
    try {
      const response = await authFetch(user, "/api/admin/markets", {
        method: "POST",
        body: JSON.stringify({ action: "global", halted }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update the global market switch.");
      setGlobalHalt(halted);
      setActionMessage(halted ? "Global trading halt enabled." : "Global trading halt disabled.");
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : "Could not update the global market switch.");
    } finally {
      setSavingSymbol(null);
    }
  };

  const filteredInstruments = instruments.filter(i => 
    i.symbol.toLowerCase().includes(searchQuery.toLowerCase()) || 
    i.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <AuthedLayout 
      title={t('nav.adminMarkets')} 
      subtitle="Market infrastructure management and availability control"
    >
      <div className="space-y-6">
        {actionMessage && <p role="status" className="border border-[#DDE8DF] bg-white px-4 py-3 text-xs text-[#172B45]">{actionMessage}</p>}
        {/* Search & Statistics Bar */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white border border-[#DDE8DF] p-4 shadow-sm">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#788596]" />
            <input 
              type="text" 
              placeholder="Search registry (e.g. BTC, Forex)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#F0F8F2] border border-[#DDE8DF] text-xs focus:outline-none focus:border-[#35B83A]"
            />
          </div>
          <div className="flex items-center space-x-6 text-[10px] font-bold uppercase tracking-widest text-[#788596]">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#35B83A]"></span>
              <span>Active: {instruments.filter(i => i.status === 'Open').length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#35B83A]"></span>
              <span>Halted: {instruments.filter(i => i.status === 'Closed').length}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white border-[#DDE8DF] overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-[#F0F8F2] border-b border-[#DDE8DF]">
                      <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-widest">Instrument</th>
                      <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-widest">Market Domain</th>
                      <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-widest text-right">Liquidity</th>
                      <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-widest text-center">Status</th>
                      <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-widest text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDE8DF] text-xs">
                    {filteredInstruments.map((inst) => (
                      <tr key={inst.symbol} className="hover:bg-[#F0F8F2] transition-colors group">
                        <td className="p-4">
                          <span className="font-mono font-bold block text-[#172B45]">{inst.symbol}</span>
                          <span className="text-[9px] text-[#788596] uppercase tracking-tighter">{inst.name}</span>
                        </td>
                        <td className="p-4 text-[#788596] uppercase text-[10px] tracking-widest">{inst.category}</td>
                        <td className="p-4 text-right font-mono text-[#788596]">
                          ${formatNumber(inst.maxStake, { notation: 'compact' })}
                        </td>
                        <td className="p-4 text-center">
                          <span className={cn(
                            "px-2 py-0.5 border text-[9px] font-bold uppercase transition-all",
                            inst.status === 'Open' ? "border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5" : "border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5"
                          )}>
                            {inst.status}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <button 
                            onClick={() => void toggleStatus(inst.symbol)} disabled={!!savingSymbol}
                            className={cn(
                              "p-2 border transition-colors shadow-sm",
                              inst.status === 'Open' ? "border-[#DDE8DF] hover:bg-[#35B83A] hover:text-white" : "border-[#35B83A] text-[#35B83A] hover:bg-[#35B83A] hover:text-white"
                            )}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="bg-white border-[#DDE8DF] p-6 shadow-sm">
              <div className="flex items-center space-x-2 text-[#35B83A] mb-4">
                <Database className="w-5 h-5" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#172B45]">Global Market Switch</h4>
              </div>
              <p className="text-[10px] text-[#788596] leading-relaxed mb-6">
                {maintenanceMode ? "Platform maintenance mode is active. Disable it in Platform Settings before resuming trade entries." : globalHalt ? "Trading is halted across all instruments. Resume only after the issue has been resolved." : "Persistent control over all practice-trading instruments. The emergency halt blocks new trade entries across the platform."}
              </p>
              <button 
                onClick={() => void toggleGlobalHalt()} disabled={!!savingSymbol || maintenanceMode}
                className="w-full py-4 bg-[#172B45] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#35B83A] transition-all border border-[#172B45] hover:border-[#35B83A] shadow-sm"
              >
                {maintenanceMode ? "Maintenance Mode Active" : globalHalt ? "Resume Market Feed" : "Emergency Halt Feed"}
              </button>
            </Card>

            <Card className="bg-white border-[#DDE8DF] p-6 shadow-sm border-t-4 border-t-[#35B83A]">
              <div className="flex items-center space-x-2 text-[#35B83A] mb-4">
                <ShieldCheck className="w-5 h-5" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#172B45]">Pricing Audit</h4>
              </div>
              <p className="text-[10px] text-[#788596] leading-relaxed">
                Varban pricing feeds are derived from deterministic multi-source index calculations. All data ticks are logged for regulatory compliance and auditability.
              </p>
            </Card>

            <div className="p-4 bg-[#F0F8F2] border border-[#DDE8DF] flex items-start space-x-3">
              <AlertTriangle className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
              <p className="text-[9px] text-[#788596] leading-relaxed uppercase font-bold">
                Status modifications propagate instantly across all active matching nodes and user terminals.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}
