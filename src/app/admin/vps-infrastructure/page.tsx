'use client';

import { useCallback, useEffect, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { CheckCircle2, CircleSlash, Loader2, RefreshCw, Server, ShieldCheck } from "lucide-react";

type Check = { id: string; name: string; ready: boolean; required: boolean; detail: string };
export default function AdminVpsInfrastructurePage() {
  const { user } = useUser();
  const [checks, setChecks] = useState<Check[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/admin/vps/status", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load infrastructure status.");
      setChecks(result.checks || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load infrastructure status."); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { void refresh(); }, [refresh]);
  const ready = checks.filter(item => item.ready).length;
  return <AuthedLayout title="VPS Infrastructure" subtitle="Physical server integration, provisioning readiness and operational controls">
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <section className="flex flex-col gap-4 rounded-2xl border border-[#DCE6F7] bg-gradient-to-br from-[#F5F8FF] via-white to-[#F8FAFC] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-[#667085]">Infrastructure control</p><h1 className="mt-1 text-2xl font-bold text-[#101828]">Connect Varban to the physical server</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#667085]">This page checks server-side configuration without exposing secrets. VPS sales remain disabled until provisioning, telemetry and payment reconciliation pass.</p></div>
        <button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#D0D5DD] bg-white px-4 py-2 text-sm font-semibold text-[#344054]">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh</button>
      </section>
      {error && <div role="alert" className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error} Confirm your administrator PIN session.</div>}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5EAF2] bg-white p-4"><p className="text-xs text-[#667085]">Readiness checks</p><p className="mt-2 text-3xl font-bold text-[#101828]">{loading ? "—" : checks.length}</p></div>
        <div className="rounded-xl border border-[#E5EAF2] bg-white p-4"><p className="text-xs text-[#667085]">Configured</p><p className="mt-2 text-3xl font-bold text-[#027A48]">{loading ? "—" : ready}</p></div>
        <div className="rounded-xl border border-[#E5EAF2] bg-white p-4"><p className="text-xs text-[#667085]">Remaining</p><p className="mt-2 text-3xl font-bold text-[#B54708]">{loading ? "—" : checks.length - ready}</p></div>
      </div>
      <section className="overflow-hidden rounded-xl border border-[#E5EAF2] bg-white">
        <header className="border-b border-[#EAECF0] p-5"><h2 className="font-semibold text-[#101828]">Integration readiness</h2><p className="mt-1 text-xs text-[#667085]">Only the presence of server-side settings is checked. Secret values are never returned.</p></header>
        <div className="divide-y divide-[#EAECF0]">{checks.map(item => <div key={item.id} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><h3 className="text-sm font-semibold text-[#344054]">{item.name}</h3>{item.required && <span className="rounded bg-[#FEF3F2] px-2 py-0.5 text-[10px] font-semibold text-[#B42318]">Required</span>}</div><p className="mt-1 max-w-3xl text-xs leading-5 text-[#667085]">{item.detail}</p></div><span className={"inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold " + (item.ready ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#027A48]" : "border-[#FEDF89] bg-[#FFFAEB] text-[#B54708]")}>{item.ready ? <CheckCircle2 className="h-4 w-4" /> : <CircleSlash className="h-4 w-4" />}{item.ready ? "Present" : "Not ready"}</span></div>)}</div>
      </section>
      <section className="rounded-xl border border-[#E5EAF2] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2"><Server className="h-5 w-5 text-[#0755F5]" /><h2 className="font-semibold text-[#101828]">Physical server connection guide</h2></div>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-[#475467]">
          <li>Confirm the hypervisor installed on the physical machine (for example Proxmox VE, libvirt/KVM, or a managed hosting panel), its public IP and supported virtualization features.</li>
          <li>Prepare isolated VM templates for each supported operating system. Use cloud-init or the hypervisor's supported guest initialization mechanism; never embed a shared root password in an image.</li>
          <li>Expose only the provider API through a private network or authenticated tunnel. Do not publish the hypervisor management port directly to the internet.</li>
          <li>Create a dedicated API service identity with least privilege for VM clone, start/stop, status, metrics and delete operations. Keep its token in Vercel server-only environment variables.</li>
          <li>Configure verified regions, templates, resource limits and prices. Each location must map to real capacity on the physical infrastructure.</li>
          <li>Test idempotent create, duplicate request, quota enforcement, metrics, suspend, resume, cancellation and deletion in staging before enabling provider access.</li>
          <li>Connect trusted payment settlement and a recurring billing worker. Require exactly-once invoice payment and renewal handling before accepting paid orders.</li>
        </ol>
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-[#D8E4FF] bg-[#F5F8FF] p-3 text-xs leading-5 text-[#344054]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0755F5]" /> Never paste API tokens, SSH private keys, root passwords or service-account JSON into this page or chat. Add secrets directly to Vercel Project → Settings → Environment Variables.</p>
      </section>
    </div>
  </AuthedLayout>;
}
