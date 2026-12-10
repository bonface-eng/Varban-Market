'use client';

import AppSelect from '@/components/ui/app-select';

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import placeholderImages from "@/app/lib/placeholder-images.json";
import VpsPageBanner from "@/components/vps/VpsPageBanner";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { AlertTriangle, ArrowLeft, ArrowRight, Loader2, MapPin } from "lucide-react";

type Overview = {
  configured: boolean;
  provider: { configured: boolean };
  catalog: {
    plans: Array<{ id: string; name: string; priceUsd: number; vcpu: number; ramGb: number; storageGb: number; billingInterval: string }>;
    locations: Array<{ id: string; name: string; country: string; countryCode: string; region: string }>;
    operatingSystems: Array<{ id: string; name: string; family: string }>;
  };
};
export default function VpsSetupPage() {
  const { user } = useUser();
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [planId, setPlanId] = useState(() => typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("planId") || "");
  const [locationId, setLocationId] = useState("");
  const [osId, setOsId] = useState("");
  const [hostname, setHostname] = useState("");
  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/client/vps/overview", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load VPS setup options.");
      setData(result);
      if (!planId && result.catalog.plans[0]) setPlanId(result.catalog.plans[0].id);
      if (!locationId && result.catalog.locations[0]) setLocationId(result.catalog.locations[0].id);
      if (!osId && result.catalog.operatingSystems[0]) setOsId(result.catalog.operatingSystems[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load VPS setup options."); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { void refresh(); }, [refresh]);
  const plan = data?.catalog.plans.find(item => item.id === planId);
  const selectedLocation = data?.catalog.locations.find(item => item.id === locationId);
  const selectedOs = data?.catalog.operatingSystems.find(item => item.id === osId);
  const canContinue = Boolean(data?.configured && plan && selectedLocation && selectedOs && /^[a-zA-Z0-9-]{3,63}$/.test(hostname));
  const next = "/client/vps/guides?planId=" + encodeURIComponent(planId) + "&locationId=" + encodeURIComponent(locationId) + "&osId=" + encodeURIComponent(osId) + "&hostname=" + encodeURIComponent(hostname);
  return <AuthedLayout title="VPS setup" subtitle="Choose a verified plan, data-centre location and operating system">
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/client/vps" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#191719]"><ArrowLeft className="h-4 w-4" /> Back to VPS</Link><Link href="/client/vps/guides" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#F36B0B]">Open dedicated setup guides <ArrowRight className="h-4 w-4" /></Link></div>
      <VpsPageBanner eyebrow="New server configuration" title="Configure your VPS" description="Select only locations, operating-system templates and plans enabled by the infrastructure administrator. Payment and server creation require verified provider and billing checks." image={placeholderImages.infrastructure.url} imageAlt="Server racks inside a secure data centre" compact />
      {error && <div role="alert" className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error}</div>}
      {loading ? <div className="rounded-xl border border-[#E7E3E0] bg-white p-6 text-sm text-[#777477]"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading verified options…</div> : !data?.configured ? <div className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-5 text-sm leading-6 text-[#854D0E]"><div className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" /> VPS catalogue is not active</div><p className="mt-2">An administrator must publish verified plans, locations and operating-system templates. No placeholder locations or prices are shown.</p></div> : <>
        <section className="grid gap-4 sm:grid-cols-2">
          <label className="block rounded-xl border border-[#E7E3E0] bg-white p-4"><span className="text-xs font-semibold uppercase tracking-wide text-[#777477]">VPS plan</span><AppSelect value={planId} onChange={event => setPlanId(event.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm text-[#191719]">{data.catalog.plans.map(item => <option key={item.id} value={item.id}>{item.name + " · " + item.vcpu + " vCPU · " + item.ramGb + " GB RAM · $" + item.priceUsd.toFixed(2) + " / " + item.billingInterval}</option>)}</AppSelect></label>
          <label className="block rounded-xl border border-[#E7E3E0] bg-white p-4"><span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#777477]"><MapPin className="h-3.5 w-3.5" /> Server location</span><AppSelect value={locationId} onChange={event => setLocationId(event.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm text-[#191719]"><option value="">Select location</option>{data.catalog.locations.map(item => <option key={item.id} value={item.id}>{item.name + " · " + item.country}</option>)}</AppSelect></label>
          <label className="block rounded-xl border border-[#E7E3E0] bg-white p-4"><span className="text-xs font-semibold uppercase tracking-wide text-[#777477]">Operating system</span><AppSelect value={osId} onChange={event => setOsId(event.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm text-[#191719]"><option value="">Select operating system</option>{data.catalog.operatingSystems.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</AppSelect></label>
          <label className="block rounded-xl border border-[#E7E3E0] bg-white p-4"><span className="text-xs font-semibold uppercase tracking-wide text-[#777477]">Server hostname</span><input value={hostname} onChange={event => setHostname(event.target.value)} maxLength={63} placeholder="e.g. trading-node-01" className="mt-2 min-h-12 w-full rounded-lg border border-[#E7E3E0] px-3 text-sm text-[#191719]" /><span className="mt-1 block text-xs text-[#777477]">3–63 letters, numbers or hyphens.</span></label>
        </section>
        <section className="rounded-xl border border-[#E7E3E0] bg-white p-5"><h2 className="font-semibold text-[#191719]">Configuration summary</h2><dl className="mt-3 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-[#777477]">Plan</dt><dd className="mt-1 font-semibold text-[#191719]">{plan?.name || "Not selected"}</dd></div><div><dt className="text-xs text-[#777477]">Recurring price</dt><dd className="mt-1 font-semibold text-[#191719]">{plan ? "$" + plan.priceUsd.toFixed(2) + " / " + plan.billingInterval : "—"}</dd></div><div><dt className="text-xs text-[#777477]">Location</dt><dd className="mt-1 font-semibold text-[#191719]">{selectedLocation?.name || "Not selected"}</dd></div><div><dt className="text-xs text-[#777477]">Operating system</dt><dd className="mt-1 font-semibold text-[#191719]">{selectedOs?.name || "Not selected"}</dd></div></dl><div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-[#777477]">Provider connection and payment verification are mandatory.</p><Link aria-disabled={!canContinue} tabIndex={canContinue ? 0 : -1} href={canContinue ? next : "#"} className={"inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold " + (canContinue ? "bg-[#F36B0B] text-white" : "cursor-not-allowed bg-[#E7EFE8] text-[#777477]")}>Continue to setup guides <ArrowRight className="h-4 w-4" /></Link></div>
          {!data.provider.configured && <p className="mt-3 text-xs leading-5 text-[#B54708]">Physical-server provisioning is not connected. No order or payment can be submitted yet.</p>}
        </section>
      </>}
    </div>
  </AuthedLayout>;
}
