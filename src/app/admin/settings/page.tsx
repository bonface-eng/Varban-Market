'use client';

import AppSelect from '@/components/ui/app-select';

import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Settings, ShieldCheck, DollarSign, Activity, Save, AlertTriangle, Database, Globe } from "lucide-react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { useState, useEffect } from "react";

/**
 * @fileOverview Global Platform Configuration Node.
 * Manages system-wide parameters, operational thresholds, and API configurations.
 */

export default function PlatformSettings() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  
  const [formData, setFormData] = useState({
    maintenanceMode: false,
    payoutRate: 85,
    minDeposit: 10,
    maxDeposit: 100000,
    supportEmail: "support@varbanmarkets.com",
    primaryMarketProvider: "Automatic",
    phoneOtpRequired: false,
  });


  useEffect(() => {
    let active = true;
    if (!user) { setLoading(false); return; }
    (async () => {
      try {
        const response = await authFetch(user, "/api/admin/platform-settings", { method: "GET", cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load settings.");
        if (active && result.settings) {
          setFormData({
            maintenanceMode: result.settings.maintenanceMode ?? false,
            payoutRate: result.settings.payoutRate ?? 85,
            minDeposit: result.settings.minDeposit ?? 10,
            maxDeposit: result.settings.maxDeposit ?? 100000,
            supportEmail: result.settings.supportEmail ?? "support@varbanmarkets.com",
            primaryMarketProvider: result.settings.primaryMarketProvider ?? "Automatic",
            phoneOtpRequired: result.settings.phoneOtpRequired === true,
          });
        }
      } catch (error) {
        if (active) alert(error instanceof Error ? error.message : "Could not load platform settings.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user]);

  const handleSave = async () => {
    if (!user || isSaving) return;
    setIsSaving(true);
    setNotice(null);
    try {
      const response = await authFetch(user, "/api/admin/platform-settings", {
        method: "PUT",
        body: JSON.stringify(formData),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save platform settings.");
      setNotice({ kind: "success", text: "Platform settings saved successfully." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not save platform settings." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AuthedLayout 
      title="Platform Settings" 
      subtitle="Root authority configuration and global state management"
    >
      <div className="max-w-5xl mx-auto space-y-6 pb-20">
        {notice && <p role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "border border-[#C43D3D]/30 bg-[#C43D3D]/5 p-3 text-xs text-[#C43D3D]" : "border border-[#16835B]/30 bg-[#16835B]/5 p-3 text-xs text-[#16835B]"}>{notice.text}</p>}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Column 1: Financial & Status */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white border-[#E4E4E4] p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-[#E4E4E4] pb-3 mb-6 flex items-center text-[#0A0A0A]">
                <Activity className="w-3.5 h-3.5 mr-2 text-[#0055FF]" />
                Operational Status
              </h3>
              <div className="flex justify-between items-center p-4 bg-[#F7F7F5] border border-[#E4E4E4]">
                <div>
                  <span className="text-[10px] font-bold uppercase block text-[#0A0A0A]">Maintenance Mode</span>
                  <p className="text-[9px] text-[#6B7280]">Disables all trading operations globally.</p>
                </div>
                <input 
                  type="checkbox" 
                  checked={formData.maintenanceMode}
                  onChange={(e) => setFormData({...formData, maintenanceMode: e.target.checked})}
                  className="w-5 h-5 accent-[#0055FF] cursor-pointer"
                />
              </div>
            </Card>

            <Card className="bg-white border-[#E4E4E4] p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-[#E4E4E4] pb-3 mb-6 flex items-center text-[#0A0A0A]">
                <Database className="w-3.5 h-3.5 mr-2 text-[#16835B]" />
                Market Data Node Configuration
              </h3>
              <div className="space-y-6">
                <div>
                  <label className="text-[9px] font-bold text-[#6B7280] uppercase block mb-1.5">Primary Data Node (Active Feed)</label>
                  <AppSelect 
                    value={formData.primaryMarketProvider}
                    onChange={(e) => setFormData({...formData, primaryMarketProvider: e.target.value})}
                    className="w-full bg-[#F7F7F5] border border-[#E4E4E4] p-3 text-xs font-bold focus:outline-none focus:border-[#0055FF] appearance-none cursor-pointer"
                  >
                    <option value="Automatic">Automatic Failover (Intelligent)</option>
                    <option value="Coinbase">Coinbase CDP (High-Precision)</option>
                    <option value="TwelveData">Twelve Data (Institutional)</option>
                    <option value="AlphaVantage">Alpha Vantage (Forex Specialization)</option>
                    <option value="Finnhub">Finnhub (SME Feed)</option>
                  </AppSelect>
                </div>

                <div className="border-l-2 border-[#16835B] pl-4 space-y-2">
                  <span className="text-[10px] font-bold uppercase text-[#16835B]">Provider credentials</span>
                  <p className="text-[10px] leading-relaxed text-[#6B7280]">API keys and webhook secrets are managed only through Vercel environment variables. They are not stored in Firestore or sent to the browser. Configure TWELVE_DATA_API_KEY, FINNHUB_API_KEY and ALPHA_VANTAGE_API_KEY as server-only Vercel environment variables for optional market-data fallbacks. Biquote and Binance public feeds do not require keys.</p>
                </div>
              </div>
            </Card>

            <Card className="bg-white border-[#E4E4E4] p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-[#E4E4E4] pb-3 mb-6 flex items-center text-[#0A0A0A]">
                <DollarSign className="w-3.5 h-3.5 mr-2 text-[#16835B]" />
                Financial Thresholds
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="text-[9px] font-bold text-[#6B7280] uppercase block mb-1.5">Standard Payout Rate (%)</label>
                  <input 
                    type="number"
                    value={formData.payoutRate}
                    onChange={(e) => setFormData({...formData, payoutRate: Number(e.target.value)})}
                    className="w-full bg-[#F7F7F5] border border-[#E4E4E4] p-3 text-xs font-mono focus:outline-none focus:border-[#0055FF]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[9px] font-bold text-[#6B7280] uppercase block mb-1.5">Min Deposit (USD)</label>
                    <input 
                      type="number"
                      value={formData.minDeposit}
                      onChange={(e) => setFormData({...formData, minDeposit: Number(e.target.value)})}
                      className="w-full bg-[#F7F7F5] border border-[#E4E4E4] p-3 text-xs font-mono focus:outline-none focus:border-[#0055FF]"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-[#6B7280] uppercase block mb-1.5">Max Deposit (USD)</label>
                    <input 
                      type="number"
                      value={formData.maxDeposit}
                      onChange={(e) => setFormData({...formData, maxDeposit: Number(e.target.value)})}
                      className="w-full bg-[#F7F7F5] border border-[#E4E4E4] p-3 text-xs font-mono focus:outline-none focus:border-[#0055FF]"
                    />
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Column 2: Authority & Domain */}
          <div className="space-y-6">
            <Card className="bg-white border-[#E4E4E4] p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-[#E4E4E4] pb-3 mb-6 flex items-center text-[#0A0A0A]">
                <Globe className="w-3.5 h-3.5 mr-2 text-[#6B7280]" />
                Identity & Domain
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4 border border-[#E4E4E4] bg-[#F7F7F5] p-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase block text-[#0A0A0A]">Require phone OTP at registration</span>
                    <p className="mt-1 text-[10px] leading-relaxed text-[#6B7280]">Optional by default. KYC document uploads and admin approval remain mandatory regardless of this setting.</p>
                  </div>
                  <input type="checkbox" aria-label="Require phone OTP at registration" checked={formData.phoneOtpRequired} onChange={(e) => setFormData({...formData, phoneOtpRequired: e.target.checked})} className="h-5 w-5 shrink-0 cursor-pointer accent-[#0A0A0A]" />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-[#6B7280] uppercase block mb-1.5">Primary Support Domain</label>
                  <input 
                    type="email"
                    value={formData.supportEmail}
                    onChange={(e) => setFormData({...formData, supportEmail: e.target.value})}
                    className="w-full bg-[#F7F7F5] border border-[#E4E4E4] p-3 text-xs focus:outline-none focus:border-[#0A0A0A]"
                  />
                </div>
              </div>
            </Card>

            <Card className="bg-white border border-[#0055FF] p-6 border-b-4 border-b-[#0055FF] shadow-sm">
              <ShieldCheck className="w-8 h-8 text-[#0055FF] mb-4" />
              <h4 className="text-xs font-bold uppercase tracking-wider mb-2 text-[#0A0A0A]">Authority Confirmation</h4>
              <p className="text-[10px] text-[#6B7280] leading-relaxed mb-6">
                Modifying global platform parameters will propagate changes across all user sessions instantly. Ensure all metrics are verified against institutional liquidity boundaries.
              </p>
              <button 
                onClick={handleSave}
                disabled={loading || isSaving}
                className="w-full py-4 bg-[#0A0A0A] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#0055FF] transition-all flex items-center justify-center space-x-2 shadow-sm"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? "Saving…" : "Save Settings"}</span>
              </button>
            </Card>

            <div className="flex items-start space-x-3 p-4 bg-[#0055FF]/5 border border-[#0055FF]/20">
              <AlertTriangle className="w-4 h-4 text-[#0055FF] shrink-0 mt-0.5" />
              <p className="text-[9px] text-[#6B7280] uppercase font-bold leading-relaxed">
                Platform modifications are logged in the immutable audit ledger. Market feed changes may take up to 30 seconds to propagate.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}
