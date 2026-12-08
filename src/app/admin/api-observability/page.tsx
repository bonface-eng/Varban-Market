'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { Activity, AlertTriangle, CheckCircle2, Clock3, RefreshCw, Search, ShieldAlert, XCircle } from "lucide-react";

type Provider = { id: string; name: string; kind: string; keyName: string; configured: boolean };
type ApiLog = {
  id: string; timestamp?: string; integration?: string; operation?: string; severity?: string;
  statusCode?: number | null; errorCode?: string; message?: string; endpoint?: string;
  requestPath?: string; httpMethod?: string; durationMs?: number | null; requestId?: string;
  keyName?: string; keyConfigured?: boolean; source?: string; details?: Record<string, unknown>;
};
type Credential = { name: string; configured: boolean };
type Payload = { providers: Provider[]; credentials: Credential[]; logs: ApiLog[]; generatedAt: string; retentionNote?: string };

function dateLabel(value?: string) {
  if (!value) return "Unknown time";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

export default function AdminApiObservabilityPage() {
  const { user } = useUser();
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [severity, setSeverity] = useState("all");

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/admin/api-observability", { method: "GET", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load API errors.");
      setPayload(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load API errors.");
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void refresh(); }, [refresh]);

  const logs = useMemo(() => (payload?.logs || []).filter((item) => {
    const text = [item.integration, item.operation, item.message, item.endpoint, item.requestPath, item.errorCode, item.keyName].join(" ").toLowerCase();
    return (!search.trim() || text.includes(search.trim().toLowerCase()))
      && (source === "all" || item.source === source)
      && (severity === "all" || item.severity === severity);
  }), [payload, search, source, severity]);

  const critical = (payload?.logs || []).filter(x => x.severity === "critical").length;
  const configured = (payload?.providers || []).filter(x => x.configured).length;
  const failed = (payload?.logs || []).length;

  return <AuthedLayout title="API & Integration Monitoring" subtitle="Central error reporting for external providers, API keys and internal platform services">
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <section className="flex flex-col gap-4 rounded-2xl border border-[#DCE6F7] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-[#667085]">Operations observability</p><h1 className="mt-1 text-xl font-bold text-[#101828] sm:text-2xl">API health and error centre</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-[#667085]">Inspect provider failures, internal API exceptions, status codes, latency and credential configuration. Secret values are never displayed or logged.</p></div>
        <button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#D0D5DD] px-4 py-2 text-sm font-semibold text-[#344054]"><RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"}/>Refresh</button>
      </section>

      {error && <div role="alert" className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error} Ensure your administrator PIN session is active.</div>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5EAF2] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#667085]"><Activity className="h-4 w-4"/>Configured integrations</div><p className="mt-2 text-3xl font-bold text-[#101828]">{loading ? "—" : configured}</p></div>
        <div className="rounded-xl border border-[#E5EAF2] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#667085]"><AlertTriangle className="h-4 w-4"/>Recorded API errors</div><p className="mt-2 text-3xl font-bold text-[#B54708]">{loading ? "—" : failed}</p></div>
        <div className="rounded-xl border border-[#E5EAF2] bg-white p-4"><div className="flex items-center gap-2 text-xs text-[#667085]"><ShieldAlert className="h-4 w-4"/>Critical internal failures</div><p className="mt-2 text-3xl font-bold text-[#B42318]">{loading ? "—" : critical}</p></div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white">
        <header className="border-b border-[#EAECF0] px-5 py-4"><h2 className="text-sm font-bold text-[#101828]">Provider and credential inventory</h2><p className="mt-1 text-xs text-[#667085]">Presence checks only. No secret values, tokens or full connection strings are exposed.</p></header>
        <div className="border-b border-[#EAECF0] px-5 py-4"><h3 className="text-xs font-bold uppercase tracking-wider text-[#475467]">Discovered server credentials</h3><p className="mt-1 text-xs text-[#667085]">Automatically enumerates server environment variable names matching API key, secret, token, database, service-account and access-key patterns.</p><div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{(payload?.credentials || []).map(item => <div key={item.name} className="flex items-center justify-between gap-2 rounded-lg border border-[#EAECF0] px-3 py-2"><span className="break-all font-mono text-[11px] text-[#475467]">{item.name}</span><span className={item.configured ? "shrink-0 text-[10px] font-semibold text-[#027A48]" : "shrink-0 text-[10px] font-semibold text-[#B54708]"}>{item.configured ? "Present" : "Empty"}</span></div>)}</div></div>
        <div className="grid grid-cols-1 gap-px bg-[#EAECF0] sm:grid-cols-2 lg:grid-cols-3">
          {(payload?.providers || []).map(provider => <div key={provider.id} className="flex min-w-0 items-start justify-between gap-3 bg-white p-4">
            <div className="min-w-0"><p className="text-sm font-semibold text-[#344054]">{provider.name}</p><p className="mt-1 text-xs text-[#667085]">{provider.kind}{provider.keyName ? " · " + provider.keyName : " · No API key required"}</p></div>
            <span className={provider.configured ? "inline-flex shrink-0 items-center gap-1 rounded-md bg-[#ECFDF3] px-2 py-1 text-[10px] font-semibold text-[#027A48]" : "inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FFFAEB] px-2 py-1 text-[10px] font-semibold text-[#B54708]"}>{provider.configured ? <CheckCircle2 className="h-3 w-3"/> : <AlertTriangle className="h-3 w-3"/>}{provider.configured ? "Present" : "Missing"}</span>
          </div>)}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white">
        <header className="border-b border-[#EAECF0] p-5"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><h2 className="text-sm font-bold text-[#101828]">Error event stream</h2><p className="mt-1 text-xs text-[#667085]">Latest 300 recorded failures. Refresh to retrieve new events.</p></div><div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative"><span className="sr-only">Search errors</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-[#98A2B3]"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search errors, provider, route..." className="h-10 w-full rounded-lg border border-[#D0D5DD] pl-9 pr-3 text-sm sm:w-64"/></label>
          <select value={source} onChange={e => setSource(e.target.value)} className="h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"><option value="all">All sources</option><option value="external">External APIs</option><option value="internal">Internal APIs</option></select>
          <select value={severity} onChange={e => setSeverity(e.target.value)} className="h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"><option value="all">All severity</option><option value="warning">Warning</option><option value="error">Error</option><option value="critical">Critical</option></select>
        </div></div></header>
        {loading ? <div className="p-10 text-center text-sm text-[#667085]">Loading API error events…</div> : logs.length === 0 ? <div className="p-10 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-[#039855]"/><p className="mt-3 text-sm font-semibold text-[#344054]">No matching API errors</p><p className="mt-1 text-xs text-[#667085]">Events will appear here when monitored services report failures.</p></div> : <div className="divide-y divide-[#EAECF0]">{logs.map(log => <article key={log.id} className="space-y-2 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-bold text-[#101828]">{log.integration || "Unknown integration"}</span><span className="rounded bg-[#F2F4F7] px-2 py-1 text-[10px] font-semibold text-[#475467]">{log.source || "external"}</span><span className="rounded bg-[#FEF3F2] px-2 py-1 text-[10px] font-semibold text-[#B42318]">{log.severity || "error"}</span>{log.statusCode ? <span className="text-xs font-mono text-[#667085]">HTTP {log.statusCode}</span> : null}<span className="ml-auto text-xs text-[#667085]">{dateLabel(log.timestamp)}</span></div>
          <p className="break-words text-sm text-[#344054]">{log.message || "No error message supplied."}</p>
          <div className="grid grid-cols-1 gap-1 text-xs text-[#667085] sm:grid-cols-2"><p>Operation: <span className="font-medium text-[#475467]">{log.operation || "—"}</span></p><p>Endpoint: <span className="break-all font-mono text-[#475467]">{log.endpoint || log.requestPath || "—"}</span></p><p>Credential: <span className="font-medium text-[#475467]">{log.keyName || "Public / internal credential"}</span> · {log.keyConfigured ? "configured" : "not recorded"}</p><p>Latency: <span className="font-medium text-[#475467]">{typeof log.durationMs === "number" ? log.durationMs + " ms" : "—"}</span> · {log.errorCode || "No error code"}</p></div>
          {log.requestId && <p className="break-all font-mono text-[10px] text-[#98A2B3]">Request ID: {log.requestId}</p>}
        </article>)}</div>}
        <footer className="border-t border-[#EAECF0] px-5 py-3 text-xs text-[#667085]">{payload?.retentionNote || "Secrets are excluded from event records."} · Updated {dateLabel(payload?.generatedAt)}</footer>
      </section>
    </div>
  </AuthedLayout>;
}
