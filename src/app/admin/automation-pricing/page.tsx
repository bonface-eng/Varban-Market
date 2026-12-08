'use client';

import { useEffect, useState } from "react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Loader2, Save, RefreshCw } from "lucide-react";

type PriceRow = { id: string; name: string; category: string; markets: string[]; enabled: boolean; priceUsd: number };

export default function AdminAutomationPricingPage() {
  const { user, loading: authLoading } = useUser();
  const [enabled, setEnabled] = useState(false);
  const [templates, setTemplates] = useState<PriceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/admin/automation-pricing");
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Pricing could not be loaded.");
      setEnabled(data.enabled === true);
      setTemplates(Array.isArray(data.templates) ? data.templates.map((item: PriceRow) => ({ ...item, priceUsd: Number(item.priceUsd || 0) })) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pricing could not be loaded.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (authLoading) return;
    if (user) void load();
    else { setLoading(false); setError("Sign in with an administrator account and complete PIN verification."); }
  }, [user?.uid, authLoading]);

  const save = async () => {
    if (!user || saving) return;
    if (templates.some(item => !Number.isFinite(item.priceUsd) || item.priceUsd < 0 || item.priceUsd > 1000 || Math.round(item.priceUsd * 100) !== item.priceUsd * 100)) {
      setError("Each price must be between USD 0 and USD 1,000 with up to two decimal places."); return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await authFetch(user, "/api/admin/automation-pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, templates }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Pricing could not be saved.");
      setNotice("Automation pricing and access settings have been saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pricing could not be saved.");
    } finally { setSaving(false); }
  };

  return (
    <AuthedLayout title="Automation Pricing" subtitle="Configure paid access to every automation strategy">
      <div className="mx-auto max-w-6xl space-y-5 pb-12">
        <Card className="border-[#DDE3EC] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#667085]">Commercial controls</p>
              <h2 className="mt-2 text-base font-semibold text-[#101828]">Automation marketplace paywall</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-[#667085]">Set a one-time USD price for each strategy. Traders purchase access using their real wallet balance. An active entitlement is required by the execution engine.</p>
            </div>
            <label className="flex min-h-11 items-center gap-3 border border-[#D0D5DD] px-4 py-2 text-sm font-semibold text-[#344054]">
              <input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} className="h-4 w-4 accent-[#101828]" />
              Enable paywall
            </label>
          </div>
          <div className="mt-5 grid gap-3 border-t border-[#EAECF0] pt-4 sm:grid-cols-3">
            <div><p className="text-[10px] uppercase tracking-wider text-[#667085]">Billing model</p><p className="mt-1 text-sm font-semibold text-[#101828]">One-time per strategy</p></div>
            <div><p className="text-[10px] uppercase tracking-wider text-[#667085]">Payment source</p><p className="mt-1 text-sm font-semibold text-[#101828]">Real wallet balance</p></div>
            <div><p className="text-[10px] uppercase tracking-wider text-[#667085]">Currency</p><p className="mt-1 text-sm font-semibold text-[#101828]">USD</p></div>
          </div>
        </Card>

        {error && <p role="alert" className="border border-[#FDA29B] bg-[#FEF3F2] p-3 text-sm text-[#B42318]">{error}</p>}
        {notice && <p role="status" className="border border-[#ABEFC6] bg-[#ECFDF3] p-3 text-sm text-[#067647]">{notice}</p>}

        <Card className="overflow-hidden border-[#DDE3EC] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECF0] p-4 sm:p-5">
            <div><h3 className="text-sm font-semibold text-[#101828]">Strategy price list</h3><p className="mt-1 text-xs text-[#667085]">{templates.length} automation strategies available for configuration</p></div>
            <button type="button" onClick={() => void load()} disabled={loading || saving} className="inline-flex min-h-9 items-center gap-2 border border-[#D0D5DD] px-3 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB] disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
          </div>
          {loading ? <div className="p-12 text-center text-sm text-[#667085]"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading pricing catalogue…</div> : (
            <div className="divide-y divide-[#EAECF0]">
              {templates.map(item => (
                <div key={item.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_130px_150px] sm:items-center sm:px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#101828]">{item.name}</p>
                    <p className="mt-1 text-[11px] text-[#667085]">{item.category} · {item.markets.map(market => market === "standard" ? "Markets" : "Derived").join(" / ")}</p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-[#475467]"><input type="checkbox" checked={item.enabled} onChange={event => setTemplates(rows => rows.map(row => row.id === item.id ? { ...row, enabled: event.target.checked } : row))} className="h-4 w-4 accent-[#101828]" /> Available</label>
                  <label className="block"><span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#667085]">Price (USD)</span><input type="number" min="0" max="1000" step="0.01" value={item.priceUsd} onChange={event => setTemplates(rows => rows.map(row => row.id === item.id ? { ...row, priceUsd: Number(event.target.value) } : row))} className="min-h-10 w-full border border-[#D0D5DD] px-3 text-sm text-[#101828] outline-none focus:border-[#344054]" /></label>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 border-t border-[#EAECF0] bg-[#F9FAFB] p-4 sm:flex-row sm:justify-end sm:px-5">
            <button type="button" onClick={() => void load()} disabled={loading || saving} className="min-h-10 border border-[#D0D5DD] bg-white px-4 text-xs font-semibold text-[#344054]">Discard changes</button>
            <button type="button" onClick={() => void save()} disabled={loading || saving || templates.length === 0} className="inline-flex min-h-10 items-center justify-center gap-2 bg-[#101828] px-5 text-xs font-semibold text-white hover:bg-[#344054] disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save pricing</button>
          </div>
        </Card>
        <p className="text-xs leading-5 text-[#667085]">Turning off the paywall blocks new purchases. Existing paid entitlements remain valid. Set a strategy to unavailable to block new purchases; existing owners keep access.</p>
      </div>
    </AuthedLayout>
  );
}
