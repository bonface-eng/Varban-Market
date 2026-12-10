'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import AuthedLayout from "@/components/layout/AuthedLayout";
import placeholderImages from "@/app/lib/placeholder-images.json";
import VpsPageBanner from "@/components/vps/VpsPageBanner";
import { AlertTriangle, CalendarDays, CreditCard, FileText, Loader2, RefreshCw, Server, Activity } from "lucide-react";

type BillingData = { billing: any; instances: any[]; invoices: any[]; usage: any[]; provider: { configured: boolean } };
const dateLabel = (value: any) => value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "Not available";
const money = (value: any) => Number.isFinite(Number(value)) ? "$" + Number(value).toFixed(2) : "—";

export default function VpsBillingPage() {
  const { user } = useUser();
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/client/vps/overview", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load VPS billing.");
      setData(result);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load VPS billing."); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { void refresh(); }, [refresh]);
  const totalBandwidth = useMemo(() => (data?.usage || []).reduce((sum, item) => sum + Number(item.bandwidthGb || 0), 0), [data]);
  const current = data?.billing;
  return <AuthedLayout title="VPS billing" subtitle="Current billing cycle, resource consumption, invoices and payment records">
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <VpsPageBanner eyebrow="VPS account billing" title="Billing and usage" description="Review recorded provider telemetry, invoices and payment records. No estimates are presented as actual consumption." image={placeholderImages.infrastructure.url} imageAlt="Enterprise server infrastructure and data centre" compact><button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold text-white">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh</button></VpsPageBanner>
      {error && <div role="alert" className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error}</div>}
      {loading ? <div className="rounded-xl border border-[#E7E3E0] bg-white p-6 text-sm text-[#777477]"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading billing records…</div> : <>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-xl border border-[#E7E3E0] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#777477]"><CalendarDays className="h-4 w-4" /> Current cycle</div><p className="mt-3 text-sm font-bold text-[#191719]">{current ? dateLabel(current.cycleStart) + " – " + dateLabel(current.cycleEnd) : "No active cycle"}</p></article>
          <article className="rounded-xl border border-[#E7E3E0] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#777477]"><FileText className="h-4 w-4" /> Next invoice</div><p className="mt-3 text-lg font-bold text-[#191719]">{dateLabel(current?.nextInvoiceAt)}</p></article>
          <article className="rounded-xl border border-[#E7E3E0] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#777477]"><Server className="h-4 w-4" /> Active servers</div><p className="mt-3 text-lg font-bold text-[#191719]">{String(data?.instances?.filter(item => ["active", "running"].includes(String(item.status).toLowerCase())).length || 0)}</p></article>
          <article className="rounded-xl border border-[#E7E3E0] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#777477]"><Activity className="h-4 w-4" /> Recorded bandwidth</div><p className="mt-3 text-lg font-bold text-[#191719]">{data?.usage?.length ? totalBandwidth.toFixed(2) + " GB" : "No telemetry"}</p></article>
        </section>
        {!data?.provider?.configured && <div className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-4 text-sm leading-6 text-[#854D0E]"><div className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" /> Billing is not active</div><p className="mt-1">The physical-server provider is not connected. No recurring charge, usage meter or payment collection is enabled. Existing invoices and usage records, if any, remain visible below.</p></div>}
        <section className="overflow-hidden rounded-xl border border-[#E7E3E0] bg-white"><header className="border-b border-[#E7EFE8] p-5"><h2 className="font-semibold text-[#191719]">Current billing cycle</h2><p className="mt-1 text-xs text-[#777477]">Values appear only when the billing service has recorded a verified cycle.</p></header>{current ? <div className="grid gap-4 p-5 sm:grid-cols-3"><div><p className="text-xs text-[#777477]">Cycle status</p><p className="mt-1 font-semibold text-[#191719]">{current.status || "Unspecified"}</p></div><div><p className="text-xs text-[#777477]">Amount due</p><p className="mt-1 text-xl font-bold text-[#191719]">{money(current.amountDueUsd)}</p></div><div><p className="text-xs text-[#777477]">Payment method</p><p className="mt-1 font-semibold text-[#191719]">{current.paymentMethod || "Not set"}</p></div></div> : <p className="p-5 text-sm text-[#777477]">There is no active VPS billing cycle on this account.</p>}</section>
        <section className="rounded-xl border border-[#E7E3E0] bg-white p-5"><div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-[#F36B0B]"/><h2 className="font-semibold text-[#191719]">Payment methods and renewals</h2></div><p className="mt-2 text-sm leading-6 text-[#777477]">VPS invoice settlement, wallet debits and recurring renewals are not enabled yet. Existing Varban wallet top-ups do not create an automatic VPS renewal mandate. No payment can be taken from this page until the trusted VPS billing and provider workflows are connected.</p><div className="mt-4 flex flex-wrap gap-2"><span className="rounded-lg border border-[#E7EFE8] bg-[#F7FBF7] px-3 py-2 text-xs font-semibold text-[#777477]">Wallet payment · unavailable</span><span className="rounded-lg border border-[#E7EFE8] bg-[#F7FBF7] px-3 py-2 text-xs font-semibold text-[#777477]">Automatic renewal · disabled</span></div></section>
        <section className="overflow-hidden rounded-xl border border-[#E7E3E0] bg-white"><header className="border-b border-[#E7EFE8] p-5"><h2 className="font-semibold text-[#191719]">Resource usage history</h2><p className="mt-1 text-xs text-[#777477]">Timestamped samples reported by the connected VPS provider.</p></header>{data?.usage?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-[#F7FBF7] text-xs text-[#777477]"><tr>{["Recorded", "Server", "CPU", "Memory", "Disk", "Bandwidth"].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#E7EFE8]">{data.usage.slice(0, 100).map((item: any) => <tr key={item.id}><td className="px-4 py-3">{dateLabel(item.recordedAt)}</td><td className="px-4 py-3">{item.instanceName || item.instanceId || "—"}</td><td className="px-4 py-3">{item.cpuPercent == null ? "—" : Number(item.cpuPercent).toFixed(1) + "%"}</td><td className="px-4 py-3">{item.memoryUsedMb == null ? "—" : Number(item.memoryUsedMb) + " MB"}</td><td className="px-4 py-3">{item.diskUsedGb == null ? "—" : Number(item.diskUsedGb).toFixed(1) + " GB"}</td><td className="px-4 py-3">{item.bandwidthGb == null ? "—" : Number(item.bandwidthGb).toFixed(2) + " GB"}</td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-[#777477]">No provider usage samples have been recorded yet.</p>}</section>
        <section className="overflow-hidden rounded-xl border border-[#E7E3E0] bg-white"><header className="flex items-center gap-2 border-b border-[#E7EFE8] p-5"><CreditCard className="h-4 w-4 text-[#F36B0B]" /><h2 className="font-semibold text-[#191719]">Invoices and payments</h2></header>{data?.invoices?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[#F7FBF7] text-xs text-[#777477]"><tr>{["Invoice", "Issued", "Due", "Amount", "Status"].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#E7EFE8]">{data.invoices.map((item: any) => <tr key={item.id}><td className="px-4 py-3 font-semibold">{item.invoiceNumber || item.id}</td><td className="px-4 py-3">{dateLabel(item.issuedAt)}</td><td className="px-4 py-3">{dateLabel(item.dueAt)}</td><td className="px-4 py-3">{money(item.totalUsd)}</td><td className="px-4 py-3">{item.status || "—"}</td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-[#777477]">No VPS invoices have been issued.</p>}</section>
      </>}
    </div>
  </AuthedLayout>;
}
