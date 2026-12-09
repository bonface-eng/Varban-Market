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
        {notice && <p role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3 text-xs text-[#DC2626]" : "rounded-xl border border-[#35B83A]/30 bg-[#E7F7E8] p-3 text-xs text-[#248F29]"}>{notice.text}</p>}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Column 1: Financial & Status */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white border-[#DDE8DF] p-6">
              <h3 className="text-sm font-semibold border-b border-[#DDE8DF] pb-3 mb-5 flex items-center text-[#172B45]">
                <Activity className="w-4 h-4 mr-2 text-[#35B83A]" />
                Operational status
              </h3>
              <div className="flex justify-between items-center rounded-xl p-4 bg-[#F7FBF8] border border-[#DDE8DF]">
                <div>
                  <span className="text-xs font-semibold block text-[#172B45]">Maintenance mode</span>
                  <p className="text-xs text-[#788596] mt-0.5">Disables all trading operations globally.</p>
                </div>
                <input 
                  type="checkbox" 
                  checked={formData.maintenanceMode}
                  onChange={(e) => setFormData({...formData, maintenanceMode: e.target.checked})}
                  className="w-5 h-5 accent-[#35B83A] cursor-pointer"
                />
              </div>
            </Card>

            <Card className="bg-white border-[#DDE8DF] p-6">
              <h3 className="text-sm font-semibold border-b border-[#DDE8DF] pb-3 mb-5 flex items-center text-[#172B45]">
                <Database className="w-4 h-4 mr-2 text-[#35B83A]" />
                Market data node configuration
              </h3>
              <div className="space-y-5">
                <div>
                  <label className="text-xs font-semibold text-[#263445] block mb-1.5">Primary Data Node (Active Feed)</label>
                  <AppSelect 
                    value={formData.primaryMarketProvider}
                    onChange={(e) => setFormData({...formData, primaryMarketProvider: e.target.value})}
                    className="w-full rounded-lg bg-[#F7FBF8] border border-[#DDE8DF] px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#35B83A] appearance-none cursor-pointer"
                  >
                    <option value="Automatic">Automatic Failover (Intelligent)</option>
                    <option value="Coinbase">Coinbase CDP (High-Precision)</option>
                    <option value="TwelveData">Twelve Data (Institutional)</option>
                    <option value="AlphaVantage">Alpha Vantage (Forex Specialization)</option>
                    <option value="Finnhub">Finnhub (SME Feed)</option>
                  </AppSelect>
                </div>

                <div className="border-l-2 border-[#35B83A] pl-4 space-y-1.5">
                  <span className="text-xs font-semibold text-[#248F29]">Provider credentials</span>
                  <p className="text-xs leading-relaxed text-[#788596]">API keys and webhook secrets are managed only through Vercel environment variables. They are not stored in Firestore or sent to the browser. Configure TWELVE_DATA_API_KEY, FINNHUB_API_KEY and ALPHA_VANTAGE_API_KEY as server-only Vercel environment variables for optional market-data fallbacks. Biquote and Binance public feeds do not require keys.</p>
                </div>
              </div>
            </Card>

            <Card className="bg-white border-[#DDE8DF] p-6 shadow-sm">
              <h3 className="text-sm font-semibold border-b border-[#DDE8DF] pb-3 mb-5 flex items-center text-[#172B45]">
                <DollarSign className="w-4 h-4 mr-2 text-[#35B83A]" />
                Financial thresholds
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#263445] block mb-1.5">Standard Payout Rate (%)</label>
                  <input 
                    type="number"
                    value={formData.payoutRate}
                    onChange={(e) => setFormData({...formData, payoutRate: Number(e.target.value)})}
                    className="w-full rounded-lg bg-[#F7FBF8] border border-[#DDE8DF] px-3 py-2.5 text-xs font-mono focus:outline-none focus:border-[#35B83A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-[#263445] block mb-1.5">Min Deposit (USD)</label>
                    <input 
                      type="number"
                      value={formData.minDeposit}
                      onChange={(e) => setFormData({...formData, minDeposit: Number(e.target.value)})}
                      className="w-full rounded-lg bg-[#F7FBF8] border border-[#DDE8DF] px-3 py-2.5 text-xs font-mono focus:outline-none focus:border-[#35B83A]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#263445] block mb-1.5">Max Deposit (USD)</label>
                    <input 
                      type="number"
                      value={formData.maxDeposit}
                      onChange={(e) => setFormData({...formData, maxDeposit: Number(e.target.value)})}
                      className="w-full rounded-lg bg-[#F7FBF8] border border-[#DDE8DF] px-3 py-2.5 text-xs font-mono focus:outline-none focus:border-[#35B83A]"
                    />
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Column 2: Authority & Domain */}
          <div className="space-y-6">
            <Card className="bg-white border-[#DDE8DF] p-6">
              <h3 className="text-sm font-semibold border-b border-[#DDE8DF] pb-3 mb-5 flex items-center text-[#172B45]">
                <Globe className="w-4 h-4 mr-2 text-[#788596]" />
                Identity &amp; domain
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#DDE8DF] bg-[#F7FBF8] p-4">
                  <div>
                    <span className="text-xs font-semibold block text-[#172B45]">Require phone OTP at registration</span>
                    <p className="mt-1 text-xs leading-relaxed text-[#788596]">Optional by default. KYC document uploads and admin approval remain mandatory regardless of this setting.</p>
                  </div>
                  <input type="checkbox" aria-label="Require phone OTP at registration" checked={formData.phoneOtpRequired} onChange={(e) => setFormData({...formData, phoneOtpRequired: e.target.checked})} className="h-5 w-5 shrink-0 cursor-pointer accent-[#35B83A]" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#263445] block mb-1.5">Primary Support Domain</label>
                  <input 
                    type="email"
                    value={formData.supportEmail}
                    onChange={(e) => setFormData({...formData, supportEmail: e.target.value})}
                    className="w-full rounded-lg bg-[#F7FBF8] border border-[#DDE8DF] px-3 py-2.5 text-xs focus:outline-none focus:border-[#35B83A]"
                  />
                </div>
              </div>
            </Card>

            <Card className="bg-white border border-[#DDE8DF] p-6 border-b-4 border-b-[#35B83A]">
              <ShieldCheck className="w-7 h-7 text-[#35B83A] mb-3" />
              <h4 className="text-sm font-semibold mb-2 text-[#172B45]">Authority confirmation</h4>
              <p className="text-xs text-[#788596] leading-relaxed mb-5">
                Modifying global platform parameters will propagate changes across all user sessions instantly. Ensure all metrics are verified against institutional liquidity boundaries.
              </p>
              <button 
                onClick={handleSave}
                disabled={loading || isSaving}
                className="w-full rounded-lg py-3 bg-[#35B83A] text-white text-sm font-semibold hover:bg-[#2CA331] transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? "Saving…" : "Save Settings"}</span>
              </button>
            </Card>

            <div className="flex items-start space-x-3 rounded-xl p-4 bg-[#E7F7E8] border border-[#35B83A]/20">
              <AlertTriangle className="w-4 h-4 text-[#248F29] shrink-0 mt-0.5" />
              <p className="text-xs text-[#263445] leading-relaxed">
                Platform modifications are logged in the immutable audit ledger. Market feed changes may take up to 30 seconds to propagate.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}
