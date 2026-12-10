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
        <section className="flex flex-col gap-4 rounded-xl border border-[#E7E3E0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D95800]">Deployment event receiver</p>
            <h1 className="mt-1 text-xl font-bold text-[#191719] sm:text-2xl">Vercel delivery monitor</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#777477]">Inspect signed deployment notifications, delivery timestamps, regions and the original event payload. The receiver does not expose webhook secrets.</p>
          </div>
          <button onClick={() => void refresh()} disabled={loading} className="inline-flex min-h-10 rounded-lg items-center justify-center gap-2 border border-[#E7E3E0] bg-white px-4 py-2 text-sm font-semibold text-[#191719] hover:bg-[#F7FBF8] disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 text-[#F36B0B] ${loading ? "animate-spin" : ""}`}/> Refresh
          </button>
        </section>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E7E3E0] bg-white p-4"><p className="text-xs text-[#777477]">Stored deliveries</p><p className="mt-2 text-3xl font-bold text-[#191719]">{loading ? "—" : data?.count ?? 0}</p></div>
          <div className="rounded-xl border border-[#E7E3E0] bg-white p-4"><p className="text-xs text-[#777477]">Receiver secret</p><p className={`mt-2 text-sm font-semibold ${data?.configured ? "text-[#D95800]" : "text-[#DC2626]"}`}>{data?.configured ? "Configured" : "Not configured"}</p></div>
          <div className="rounded-xl border border-[#E7E3E0] bg-white p-4"><p className="text-xs text-[#777477]">Endpoint path</p><p className="mt-2 break-all font-mono text-xs text-[#191719]">{data?.endpoint || "/api/webhooks/vercel"}</p></div>
        </div>

        {!data?.configured && !loading && <div role="alert" className="flex gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#B45309]"><ShieldAlert className="h-5 w-5 shrink-0"/><p><strong>Webhook receiver not activated.</strong> Add <code>VERCEL_WEBHOOK_SECRET</code> as an encrypted Production environment variable in Vercel, using the secret generated when you create the account webhook.</p></div>}
        {error && <div role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-4 text-sm text-[#DC2626]">{error} Check your administrator PIN session and retry.</div>}

        <section className="overflow-hidden rounded-xl border border-[#E7E3E0] bg-white">
          <div className="flex flex-col gap-3 border-b border-[#E7EFE8] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2"><Webhook className="h-4 w-4 text-[#F36B0B]"/><h2 className="text-sm font-semibold text-[#191719]">Incoming event log</h2></div>
            <AppSelect aria-label="Filter webhook event type" value={filter} onChange={event => setFilter(event.target.value)} className="min-h-10 rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm text-[#191719]">
              <option value="all">All event types</option>
              <option value="deployment.created">Deployment created</option>
              <option value="deployment.succeeded">Deployment succeeded</option>
              <option value="deployment.promoted">Deployment promoted</option>
              <option value="deployment.error">Deployment error</option>
              <option value="deployment.canceled">Deployment canceled</option>
            </AppSelect>
          </div>
          {loading ? <div className="p-12 text-center text-sm text-[#777477]">Loading signed webhook deliveries…</div> :
            events.length === 0 ? <div className="p-12 text-center"><Activity className="mx-auto h-8 w-8 text-[#777477]"/><p className="mt-3 text-sm font-semibold text-[#191719]">No webhook deliveries yet</p><p className="mt-1 text-xs text-[#777477]">Once the Vercel account webhook is created and points to this endpoint, deliveries will appear here.</p></div> :
            <div className="divide-y divide-[#E7EFE8]">
              {events.map(event => <button key={event.id} onClick={() => setSelected(selected === event.id ? null : event.id)} className="flex w-full flex-col gap-2 p-4 text-left hover:bg-[#F7FBF7] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-[#191719]">{event.eventType}</span><span className="inline-flex items-center gap-1 text-[11px] text-[#F36B0B]"><CheckCircle2 className="h-3.5 w-3.5"/> Signature verified</span></div><p className="mt-1 break-all font-mono text-[11px] text-[#777477]">{event.eventId}</p></div>
                <div className="flex items-center gap-2 text-xs text-[#777477]"><Clock3 className="h-3.5 w-3.5"/>{formatDate(event.receivedAt)}<ChevronDown className={`h-4 w-4 transition-transform ${selected === event.id ? "rotate-180" : ""}`}/></div>
              </button>)}
            </div>
          }
        </section>

        {activeEvent && <section className="border border-[#E7E3E0] bg-white">
          <div className="flex items-center justify-between border-b border-[#E7EFE8] p-4"><div><h2 className="text-sm font-bold text-[#191719]">Delivery payload</h2><p className="mt-1 text-xs text-[#777477]">{activeEvent.eventType} · {activeEvent.region || "Region unavailable"}</p></div><button onClick={() => setSelected(null)} className="min-h-9 border border-[#E7E3E0] px-3 text-xs font-semibold text-[#191719]">Close</button></div>
          <div className="grid gap-3 p-4 text-xs sm:grid-cols-2"><div><span className="text-[#777477]">Event created</span><p className="mt-1 text-[#191719]">{formatDate(activeEvent.createdAt)}</p></div><div><span className="text-[#777477]">Received by Varban</span><p className="mt-1 text-[#191719]">{formatDate(activeEvent.receivedAt)}</p></div></div>
          <pre className="max-h-[32rem] overflow-auto border-t border-[#E7EFE8] bg-[#F7FBF7] p-4 text-[11px] leading-5 text-[#191719]">{JSON.stringify(activeEvent.payload, null, 2)}</pre>
        </section>}
      </div>
    </AuthedLayout>
  );
}
