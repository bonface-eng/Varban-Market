'use client';

import AppSelect from '@/components/ui/app-select';

import { useCallback, useEffect, useMemo, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { Activity, CheckCircle2, ChevronDown, Clock3, RefreshCw, ShieldAlert, Webhook } from "lucide-react";

type WebhookEvent = {
  id: string;
  eventId: string;
  eventType: string;
  region?: string | null;
  createdAt?: string | null;
  receivedAt?: string | null;
  payload: Record<string, unknown>;
  deliveryStatus: string;
};
type ResponseData = { configured: boolean; endpoint: string; events: WebhookEvent[]; count: number };

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function AdminVercelWebhooksPage() {
  const { user } = useUser();
  const [data, setData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const response = await authFetch(user, "/api/admin/vercel-webhooks", { method: "GET", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load webhook events.");
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load webhook events.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void refresh(); }, [refresh]);

  const events = useMemo(() => (data?.events || []).filter(event =>
    filter === "all" || event.eventType === filter
  ), [data, filter]);
  const activeEvent = events.find(event => event.id === selected) || data?.events.find(event => event.id === selected);

  return (
    <AuthedLayout title="Vercel Webhooks" subtitle="Deployment events received and verified from the Vercel platform">
      <div className="mx-auto max-w-6xl space-y-6 pb-16">
        <section className="flex flex-col gap-4 border border-[#DCE6F7] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#667085]">Deployment event receiver</p>
            <h1 className="mt-1 text-xl font-bold text-[#101828] sm:text-2xl">Vercel delivery monitor</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667085]">Inspect signed deployment notifications, delivery timestamps, regions and the original event payload. The receiver does not expose webhook secrets.</p>
          </div>
          <button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 border border-[#D0D5DD] bg-white px-4 py-2 text-sm font-semibold text-[#344054] disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}/> Refresh
          </button>
        </section>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="border border-[#E5EAF2] bg-white p-4"><p className="text-xs text-[#667085]">Stored deliveries</p><p className="mt-2 text-3xl font-bold text-[#101828]">{loading ? "—" : data?.count ?? 0}</p></div>
          <div className="border border-[#E5EAF2] bg-white p-4"><p className="text-xs text-[#667085]">Receiver secret</p><p className={`mt-2 text-sm font-semibold ${data?.configured ? "text-[#027A48]" : "text-[#B42318]"}`}>{data?.configured ? "Configured" : "Not configured"}</p></div>
          <div className="border border-[#E5EAF2] bg-white p-4"><p className="text-xs text-[#667085]">Endpoint path</p><p className="mt-2 break-all font-mono text-xs text-[#344054]">{data?.endpoint || "/api/webhooks/vercel"}</p></div>
        </div>

        {!data?.configured && !loading && <div role="alert" className="flex gap-3 border border-[#FEDF89] bg-[#FFFAEB] p-4 text-sm text-[#854D0E]"><ShieldAlert className="h-5 w-5 shrink-0"/><p><strong>Webhook receiver not activated.</strong> Add <code>VERCEL_WEBHOOK_SECRET</code> as an encrypted Production environment variable in Vercel, using the secret generated when you create the account webhook.</p></div>}
        {error && <div role="alert" className="border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error} Check your administrator PIN session and retry.</div>}

        <section className="overflow-hidden border border-[#E5EAF2] bg-white">
          <div className="flex flex-col gap-3 border-b border-[#EAECF0] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2"><Webhook className="h-4 w-4 text-[#175CD3]"/><h2 className="text-sm font-bold text-[#101828]">Incoming event log</h2></div>
            <AppSelect aria-label="Filter webhook event type" value={filter} onChange={event => setFilter(event.target.value)} className="min-h-10 border border-[#D0D5DD] bg-white px-3 text-sm text-[#344054]">
              <option value="all">All event types</option>
              <option value="deployment.created">Deployment created</option>
              <option value="deployment.succeeded">Deployment succeeded</option>
              <option value="deployment.promoted">Deployment promoted</option>
              <option value="deployment.error">Deployment error</option>
              <option value="deployment.canceled">Deployment canceled</option>
            </AppSelect>
          </div>
          {loading ? <div className="p-12 text-center text-sm text-[#667085]">Loading signed webhook deliveries…</div> :
            events.length === 0 ? <div className="p-12 text-center"><Activity className="mx-auto h-8 w-8 text-[#98A2B3]"/><p className="mt-3 text-sm font-semibold text-[#344054]">No webhook deliveries yet</p><p className="mt-1 text-xs text-[#667085]">Once the Vercel account webhook is created and points to this endpoint, deliveries will appear here.</p></div> :
            <div className="divide-y divide-[#EAECF0]">
              {events.map(event => <button key={event.id} onClick={() => setSelected(selected === event.id ? null : event.id)} className="flex w-full flex-col gap-2 p-4 text-left hover:bg-[#F9FAFB] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-[#101828]">{event.eventType}</span><span className="inline-flex items-center gap-1 text-[11px] text-[#027A48]"><CheckCircle2 className="h-3.5 w-3.5"/> Signature verified</span></div><p className="mt-1 break-all font-mono text-[11px] text-[#667085]">{event.eventId}</p></div>
                <div className="flex items-center gap-2 text-xs text-[#667085]"><Clock3 className="h-3.5 w-3.5"/>{formatDate(event.receivedAt)}<ChevronDown className={`h-4 w-4 transition-transform ${selected === event.id ? "rotate-180" : ""}`}/></div>
              </button>)}
            </div>
          }
        </section>

        {activeEvent && <section className="border border-[#D0D5DD] bg-white">
          <div className="flex items-center justify-between border-b border-[#EAECF0] p-4"><div><h2 className="text-sm font-bold text-[#101828]">Delivery payload</h2><p className="mt-1 text-xs text-[#667085]">{activeEvent.eventType} · {activeEvent.region || "Region unavailable"}</p></div><button onClick={() => setSelected(null)} className="min-h-9 border border-[#D0D5DD] px-3 text-xs font-semibold text-[#344054]">Close</button></div>
          <div className="grid gap-3 p-4 text-xs sm:grid-cols-2"><div><span className="text-[#667085]">Event created</span><p className="mt-1 text-[#101828]">{formatDate(activeEvent.createdAt)}</p></div><div><span className="text-[#667085]">Received by Varban</span><p className="mt-1 text-[#101828]">{formatDate(activeEvent.receivedAt)}</p></div></div>
          <pre className="max-h-[32rem] overflow-auto border-t border-[#EAECF0] bg-[#F8FAFC] p-4 text-[11px] leading-5 text-[#344054]">{JSON.stringify(activeEvent.payload, null, 2)}</pre>
        </section>}
      </div>
    </AuthedLayout>
  );
}
