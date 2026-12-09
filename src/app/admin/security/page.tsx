'use client';
import { useCallback, useEffect, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { AlertTriangle, CheckCircle2, CircleSlash, RefreshCw, ShieldAlert, ShieldCheck, Loader2 } from "lucide-react";
type Check = { id: string; name: string; category: string; status: "ready" | "missing" | "warning" | "disabled"; required: boolean; message: string };
type Result = { checks: Check[]; generatedAt: string; summary: { total: number; missingRequired: number; warnings: number; disabled: number } };
const groups = ["Core", "Security", "Payments", "Storage", "Market data"];
const status = {
 ready: { label: "Configured", cls: "border-[#ABEFC6] bg-[#EAF7EB] text-[#35B83A]", Icon: CheckCircle2 },
 missing: { label: "Missing", cls: "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]", Icon: ShieldAlert },
 warning: { label: "Review needed", cls: "border-[#FEDF89] bg-[#FFFAEB] text-[#B54708]", Icon: AlertTriangle },
 disabled: { label: "Disabled", cls: "border-[#E7EFE8] bg-[#F0F8F2] text-[#788596]", Icon: CircleSlash }
};
export default function AdminSecurityPage() {
 const { user } = useUser();
 const [data, setData] = useState<Result | null>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState("");
 const refresh = useCallback(async () => {
  if (!user) return;
  setLoading(true); setError("");
  try {
   const response = await authFetch(user, "/api/admin/security-status", { method: "GET", cache: "no-store" });
   const result = await response.json();
   if (!response.ok) throw new Error(result.error || "Security checks failed.");
   setData(result);
  } catch (e) { setError(e instanceof Error ? e.message : "Security checks failed."); }
  finally { setLoading(false); }
 }, [user]);
 useEffect(() => { void refresh(); }, [refresh]);
 return <AuthedLayout title="Security & Integrations" subtitle="Missing credentials, provider readiness and suspicious access activity">
  <div className="mx-auto max-w-6xl space-y-6 pb-16">
   <section className="flex flex-col gap-4 rounded-2xl border border-[#DCE6F7] bg-gradient-to-br from-[#F5F8FF] via-white to-[#F7FBF7] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
    <div><p className="text-xs font-semibold uppercase tracking-widest text-[#788596]">Platform security overview</p><h1 className="mt-1 text-xl font-bold text-[#172B45] sm:text-2xl">Check credentials before enabling services</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#788596]">Checks whether deployment settings exist. Secret values are never sent to the browser.</p></div>
    <button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#DDE8DF] bg-white px-4 py-2 text-sm font-semibold text-[#263445]">{loading ? <Loader2 className="h-4 w-4 animate-spin"/> : <RefreshCw className="h-4 w-4"/>} Refresh checks</button>
   </section>
   {error && <div role="alert" className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error} Ensure your administrator PIN session is active.</div>}
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
    {[["Required settings missing", data?.summary.missingRequired, "text-[#B42318]"], ["Items to review", data?.summary.warnings, "text-[#B54708]"], ["Checks completed", data?.summary.total, "text-[#172B45]"]].map(([label, value, color]) => <div key={String(label)} className="rounded-2xl border border-[#DDE8DF] bg-white p-4 shadow-sm"><p className="text-xs text-[#788596]">{label}</p><p className={`mt-2 text-3xl font-bold ${color}`}>{loading ? "—" : value ?? 0}</p></div>)}
   </div>
   {data && data.summary.missingRequired + data.summary.warnings > 0 && <div className="flex gap-3 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-4 text-sm text-[#854D0E]"><AlertTriangle className="h-5 w-5 shrink-0"/><p><strong>Configuration needs attention.</strong> Add or correct the missing values in Vercel Project → Settings → Environment Variables, then redeploy.</p></div>}
   {groups.map(group => <section key={group} className="overflow-hidden rounded-2xl border border-[#DDE8DF] bg-white shadow-sm"><header className="border-b border-[#E7EFE8] px-5 py-4"><h2 className="text-sm font-bold text-[#172B45]">{group}</h2><p className="text-xs text-[#788596]">Service configuration and readiness</p></header><div className="divide-y divide-[#F0F8F2]">{(data?.checks || []).filter(x => x.category === group).map(item => { const meta = status[item.status]; const Icon = meta.Icon; return <div key={item.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-[#263445]">{item.name}</h3>{item.required && <span className="rounded-full bg-[#FEF3F2] px-2 py-0.5 text-[10px] font-semibold text-[#B42318]">Required</span>}</div><p className="mt-1 text-xs leading-5 text-[#788596]">{item.message}</p></div><span className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.cls}`}><Icon className="h-3.5 w-3.5"/>{meta.label}</span></div>})}</div></section>)}
   <section className="rounded-2xl border border-[#DDE8DF] bg-white p-5"><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#35B83A]"/><h2 className="text-sm font-bold text-[#172B45]">Suspicious access attempts</h2></div><p className="mt-2 text-sm leading-6 text-[#788596]">Repeated incorrect administrator PIN entries are temporarily locked after five failures. Review the Security Events category in the audit log for rejected attempts and lockouts.</p><a href="/admin/audit-logs" className="mt-3 inline-flex min-h-10 items-center rounded-xl border border-[#DDE8DF] px-4 py-2 text-sm font-semibold text-[#263445]">Open audit log</a></section>
  </div>
 </AuthedLayout>;
}
