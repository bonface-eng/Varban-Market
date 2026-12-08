'use client';

import { useCallback, useEffect, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { Activity, CheckCircle2, CircleAlert, Loader2, RefreshCw, Server, Workflow } from "lucide-react";

type Option = { id: string; name: string; priceUsd?: number; billingInterval?: string };
type Config = { vps: { plans: Option[]; locations: Option[]; operatingSystems: Option[] }; automations: { templates: Array<Option & { enabled: boolean }>; enabled: boolean } };
type Check = { id: string; label: string; passed: boolean; detail: string; blocking?: boolean };
type Report = { summary: string; checks: Check[]; mode: string; sideEffects: boolean };

const field = "mt-1 min-h-11 w-full border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828] outline-none focus:border-[#344054]";

export default function AdminPurchaseTestsPage() {
  const { user, loading: authLoading } = useUser();
  const [config, setConfig] = useState<Config | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<"vps" | "automation" | null>(null);
  const [error, setError] = useState("");
  const [vpsPlan, setVpsPlan] = useState("");
  const [location, setLocation] = useState("");
  const [os, setOs] = useState("");
  const [template, setTemplate] = useState("");
  const [balance, setBalance] = useState("100");
  const [vpsReport, setVpsReport] = useState<Report | null>(null);
  const [automationReport, setAutomationReport] = useState<Report | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/admin/purchase-tests", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load purchase test configuration.");
      setConfig(data);
      setVpsPlan(current => current || data.vps.plans[0]?.id || "");
      setLocation(current => current || data.vps.locations[0]?.id || "");
      setOs(current => current || data.vps.operatingSystems[0]?.id || "");
      setTemplate(current => current || data.automations.templates[0]?.id || "");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load purchase test configuration."); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (authLoading) return; if (user) void load(); else { setLoading(false); setError("Sign in with an administrator account and complete PIN verification."); } }, [authLoading, user?.uid, load]);

  const run = async (kind: "vps" | "automation") => {
    if (!user || running) return;
    setRunning(kind); setError("");
    try {
      const response = await authFetch(user, "/api/admin/purchase-tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(kind === "vps" ? { kind, planId: vpsPlan, locationId: location, operatingSystemId: os } : { kind, templateId: template, simulatedBalance: Number(balance) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The purchase test failed.");
      if (kind === "vps") setVpsReport(data); else setAutomationReport(data);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The purchase test failed."); }
    finally { setRunning(null); }
  };

  const report = (value: Report | null) => value && <section className="mt-5 border-t border-[#EAECF0] pt-4" aria-live="polite"><p className="text-sm font-semibold leading-6 text-[#344054]">{value.summary}</p><div className="mt-3 divide-y divide-[#EAECF0]">{value.checks.map(check => <div key={check.id} className="flex items-start gap-3 py-3"><span className={"mt-0.5 " + (check.passed ? "text-[#027A48]" : check.blocking === false ? "text-[#B54708]" : "text-[#B42318]")}>{check.passed ? <CheckCircle2 className="h-4 w-4" /> : check.blocking === false ? <CircleAlert className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}</span><div className="min-w-0"><p className="text-sm font-medium text-[#344054]">{check.label}</p><p className="mt-0.5 text-xs leading-5 text-[#667085]">{check.detail}</p></div><span className="ml-auto shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#667085]">{check.passed ? "Pass" : check.blocking === false ? "Blocked" : "Fail"}</span></div>)}</div><p className="mt-2 text-[10px] uppercase tracking-wider text-[#667085]">Dry run · no side effects · {value.mode}</p></section>;

  return <AuthedLayout title="Purchase Diagnostics" subtitle="Dry-run the customer purchase journeys without moving funds or provisioning infrastructure">
    <div className="mx-auto max-w-6xl space-y-5 pb-16">
      <section className="border border-[#DCE6F7] bg-gradient-to-br from-[#F5F8FF] via-white to-[#F8FAFC] p-5 sm:p-7">
        <div className="flex items-start gap-3"><Activity className="mt-1 h-5 w-5 text-[#0755F5]" /><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#667085]">Admin quality assurance</p><h2 className="mt-1 text-xl font-bold text-[#101828]">Purchase flow test bench</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[#667085]">Tests use the current server-side catalogues and release gates. These diagnostics never call a payment provider, debit a wallet, create an entitlement, write an order or contact a VPS host.</p></div></div>
      </section>
      {error && <p role="alert" className="border border-[#FECDCA] bg-[#FEF3F2] p-3 text-sm text-[#B42318]">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="border border-[#E5EAF2] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-3"><Server className="h-5 w-5 text-[#0755F5]" /><div><h3 className="font-semibold text-[#101828]">VPS purchase test</h3><p className="text-xs text-[#667085]">Plan, region, OS, provider and checkout release gates</p></div></div>
          {loading ? <p className="mt-5 text-sm text-[#667085]"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Loading VPS catalogue…</p> : <div className="mt-5 space-y-4">
            <label className="block text-xs font-semibold text-[#475467]">VPS plan<select className={field} value={vpsPlan} onChange={e => setVpsPlan(e.target.value)}><option value="">Select a plan</option>{config?.vps.plans.map(x => <option key={x.id} value={x.id}>{x.name} · USD {x.priceUsd?.toFixed(2)} / {x.billingInterval}</option>)}</select></label>
            <label className="block text-xs font-semibold text-[#475467]">Data-centre location<select className={field} value={location} onChange={e => setLocation(e.target.value)}><option value="">Select a location</option>{config?.vps.locations.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="block text-xs font-semibold text-[#475467]">Operating system<select className={field} value={os} onChange={e => setOs(e.target.value)}><option value="">Select an OS</option>{config?.vps.operatingSystems.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <button type="button" onClick={() => void run("vps")} disabled={!!running || !vpsPlan || !location || !os} className="inline-flex min-h-11 w-full items-center justify-center gap-2 bg-[#101828] px-4 text-sm font-semibold text-white disabled:opacity-50">{running === "vps" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />} Run VPS dry-run</button>
            {report(vpsReport)}
          </div>}
        </section>
        <section className="border border-[#E5EAF2] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-3"><Workflow className="h-5 w-5 text-[#0755F5]" /><div><h3 className="font-semibold text-[#101828]">Automation purchase test</h3><p className="text-xs text-[#667085]">Strategy availability, server price and wallet affordability</p></div></div>
          {loading ? <p className="mt-5 text-sm text-[#667085]"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Loading automation catalogue…</p> : <div className="mt-5 space-y-4">
            <label className="block text-xs font-semibold text-[#475467]">Automation strategy<select className={field} value={template} onChange={e => setTemplate(e.target.value)}><option value="">Select a strategy</option>{config?.automations.templates.map(x => <option key={x.id} value={x.id}>{x.name}{x.enabled ? " · Available" : " · Not for sale"}</option>)}</select></label>
            <label className="block text-xs font-semibold text-[#475467]">Simulated wallet balance (USD)<input className={field} type="number" min="0" max="100000000" step="0.01" value={balance} onChange={e => setBalance(e.target.value)} /></label>
            <div className="border border-[#EAECF0] bg-[#F9FAFB] p-3 text-xs leading-5 text-[#667085]">The balance is test input only. The API reads the live strategy price but never reads or changes a customer's wallet.</div>
            <button type="button" onClick={() => void run("automation")} disabled={!!running || !template || !Number.isFinite(Number(balance)) || Number(balance) < 0} className="inline-flex min-h-11 w-full items-center justify-center gap-2 bg-[#101828] px-4 text-sm font-semibold text-white disabled:opacity-50">{running === "automation" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />} Run automation dry-run</button>
            {report(automationReport)}
          </div>}
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E5EAF2] bg-white p-4"><p className="text-xs leading-5 text-[#667085]">Latest configuration is read from Firestore each time the test is run. Refresh after changing catalogue or automation pricing.</p><button type="button" onClick={() => void load()} disabled={loading || !!running} className="inline-flex min-h-10 items-center gap-2 border border-[#D0D5DD] px-4 text-xs font-semibold text-[#344054] disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> Refresh configuration</button></div>
    </div>
  </AuthedLayout>;
}
