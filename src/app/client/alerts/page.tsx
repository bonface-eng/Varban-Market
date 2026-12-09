'use client';

import { useMemo, useState } from "react";
import Link from "next/link";
import { collection, doc, query, updateDoc } from "firebase/firestore";
import {
  ArrowUpRight,
  Bell,
  Check,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import PushDeliveryPanel from "@/components/notifications/PushDeliveryPanel";
import CreatePriceAlertModal from "@/components/notifications/CreatePriceAlertModal";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { authFetch } from "@/app/lib/auth-fetch";
import {
  deletePriceAlertClient,
  updatePriceAlertClient,
} from "@/app/lib/fcm-client";
import {
  describeAlertCondition,
  formatAlertPrice,
  type AlertStatus,
  type PriceAlertRecord,
} from "@/app/lib/price-alerts-core";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/app/lib/utils";

type FilterTab = "All" | AlertStatus;

interface UserNotificationDoc {
  id: string;
  type?: string;
  title?: string;
  body?: string;
  symbol?: string;
  link?: string;
  read?: boolean;
  createdAt?: number;
}

export default function PriceAlertsPage() {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();

  const alertsQuery = useMemo(() => {
    if (!db || !user?.uid) return null;
    return query(collection(db, `users/${user.uid}/priceAlerts`));
  }, [db, user?.uid]);
  const { data: alertsData, loading: alertsLoading } = useCollection<PriceAlertRecord>(alertsQuery);

  const notificationsQuery = useMemo(() => {
    if (!db || !user?.uid) return null;
    return query(collection(db, `users/${user.uid}/notifications`));
  }, [db, user?.uid]);
  const { data: notificationsData } = useCollection<UserNotificationDoc>(notificationsQuery);

  const [filter, setFilter] = useState<FilterTab>("All");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [evaluatingNow, setEvaluatingNow] = useState(false);

  const alerts = useMemo(
    () => [...(alertsData || [])].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)),
    [alertsData]
  );

  const filteredAlerts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return alerts.filter((item) => {
      if (filter !== "All" && item.status !== filter) return false;
      if (!term) return true;
      return (
        item.symbol.toLowerCase().includes(term) ||
        item.instrumentName.toLowerCase().includes(term) ||
        item.note.toLowerCase().includes(term)
      );
    });
  }, [alerts, filter, search]);

  const alertEvents = useMemo(
    () =>
      [...(notificationsData || [])]
        .filter((n) => n.type === "PRICE_ALERT" || n.type === "PRICE_ALERT_TEST")
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 12),
    [notificationsData]
  );

  const counts = useMemo(() => {
    let active = 0;
    let triggered = 0;
    let paused = 0;
    for (const a of alerts) {
      if (a.status === "Active") active += 1;
      else if (a.status === "Triggered") triggered += 1;
      else if (a.status === "Paused") paused += 1;
    }
    return { total: alerts.length, active, triggered, paused };
  }, [alerts]);

  const handleToggleStatus = async (alert: PriceAlertRecord, nextStatus: AlertStatus) => {
    if (!user) return;
    setBusyId(alert.id);
    try {
      await updatePriceAlertClient(user, db, alert.id, { status: nextStatus });
      toast({
        title: nextStatus === "Active" ? `Alert Active · ${alert.symbol}` : `Alert Paused · ${alert.symbol}`,
        description: `Target ${formatAlertPrice(alert.targetPrice, alert.symbol)}`,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Could not update alert.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (alert: PriceAlertRecord) => {
    if (!user) return;
    setBusyId(alert.id);
    try {
      await deletePriceAlertClient(user, db, alert.id);
      toast({ title: `Alert Deleted · ${alert.symbol}`, variant: "info" });
    } catch (err) {
      toast({
        title: "Delete Failed",
        description: err instanceof Error ? err.message : "Could not delete alert.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCheckNow = async () => {
    if (!user) return;
    setEvaluatingNow(true);
    try {
      const res = await authFetch(user, "/api/alerts/evaluate", { method: "POST" }).catch(() => null);
      if (res?.ok) {
        const json = await res.json();
        toast({
          title: "Price Check Complete",
          description: `Checked ${json.checked ?? 0} active alert(s) · ${json.triggered ?? 0} triggered`,
          variant: "success",
        });
      } else {
        toast({
          title: "Client Monitor Active",
          description: "Live background polling checks active thresholds every 8 seconds in your session.",
          variant: "info",
        });
      }
    } finally {
      setEvaluatingNow(false);
    }
  };

  const markRead = async (notifId: string) => {
    if (!db || !user?.uid) return;
    await updateDoc(doc(db, `users/${user.uid}/notifications`, notifId), { read: true }).catch(() => {});
  };

  return (
    <AuthedLayout
      title="Price Alerts"
      subtitle="Real-time target monitoring and Firebase Cloud Messaging push alerts"
    >
      <div className="mx-auto max-w-6xl space-y-6 pb-12">
        <div className="flex flex-col gap-4 border-b border-[#DDE8DF] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#788596] tabular-nums">
            <span className="font-semibold text-[#172B45]">{counts.active} Active</span>
            <span aria-hidden="true">·</span>
            <span>{counts.triggered} Triggered</span>
            <span aria-hidden="true">·</span>
            <span>{counts.paused} Paused</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={evaluatingNow}
              onClick={handleCheckNow}
              className="flex h-10 items-center gap-2 rounded-lg border border-[#DDE8DF] bg-white px-4 text-xs font-semibold text-[#172B45] hover:bg-[#F0F8F2] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", evaluatingNow && "animate-spin")} />
              <span>Check Prices Now</span>
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-[#35B83A] px-4 text-xs font-semibold text-white hover:bg-[#2CA331] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>New Price Alert</span>
            </button>
          </div>
        </div>

        <PushDeliveryPanel />

        <section className="overflow-hidden rounded-xl border border-[#DDE8DF] bg-white">
          <div className="flex flex-col gap-3 border-b border-[#DDE8DF] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1 rounded-lg bg-[#F0F8F2] p-1">
              {(["All", "Active", "Triggered", "Paused"] as FilterTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={cn(
                    "min-h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap",
                    filter === tab ? "bg-white font-semibold text-[#172B45] shadow-xs" : "text-[#788596] hover:text-[#172B45]"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#788596]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by symbol or note…"
                className="min-h-10 w-full rounded-lg border border-[#DDE8DF] bg-[#F7FBF8] pl-9 pr-3 text-xs text-[#172B45] focus:border-[#35B83A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {alertsLoading ? (
            <div className="p-8 text-center text-xs text-[#788596]">Loading price alerts…</div>
          ) : filteredAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Bell className="mb-3 h-8 w-8 text-[#DDE8DF]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#172B45]">
                {alerts.length === 0 ? "No price alerts configured" : "No alerts match this filter"}
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#788596]">
                Track any Forex, Crypto, Equity, Commodity, Index, or Derived Synthetic instrument and get notified the instant it reaches your price target.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="mt-4 flex h-10 items-center gap-2 rounded-lg bg-[#35B83A] px-5 text-xs font-semibold text-white hover:bg-[#2CA331]"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Price Alert</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]">
                  <tr>
                    <th className="px-4 py-3">Instrument</th>
                    <th className="px-4 py-3">Condition</th>
                    <th className="px-4 py-3 text-right">Target Price</th>
                    <th className="px-4 py-3 text-right">Last Quote</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0]">
                  {filteredAlerts.map((alert) => {
                    const terminalHref =
                      alert.marketType === "DERIVED"
                        ? `/client/derived-terminal?symbol=${encodeURIComponent(alert.symbol)}`
                        : `/client/terminal?symbol=${encodeURIComponent(alert.symbol)}`;
                    const statusTone =
                      alert.status === "Active"
                        ? "text-[#35B83A]"
                        : alert.status === "Triggered"
                        ? "text-[#35B83A]"
                        : "text-[#D97706]";

                    return (
                      <tr key={alert.id} className="hover:bg-[#FAFAFA]">
                        <td className="px-4 py-3.5">
                          <div className="font-mono font-bold text-[#172B45]">{alert.symbol}</div>
                          <div className="mt-0.5 text-[11px] text-[#788596]">
                            {alert.instrumentName}
                            {alert.note ? ` · ${alert.note}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#263445]">{describeAlertCondition(alert.condition)}</td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-[#172B45]">
                          {formatAlertPrice(alert.targetPrice, alert.symbol)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#788596]">
                          {alert.lastTriggeredPrice
                            ? formatAlertPrice(alert.lastTriggeredPrice, alert.symbol)
                            : alert.lastCheckedPrice
                            ? formatAlertPrice(alert.lastCheckedPrice, alert.symbol)
                            : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-[#788596]">
                          {alert.repeat ? `Repeat (${Math.round((alert.cooldownSeconds || 300) / 60)}m)` : "Once"}
                          <span className="block text-[11px] text-[#9CA3AF]">
                            {alert.channels?.push ? "Push" : ""}
                            {alert.channels?.push && alert.channels?.inApp ? " · " : ""}
                            {alert.channels?.inApp ? "Feed" : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={cn("font-semibold", statusTone)}>{alert.status}</span>
                          {alert.triggerCount > 0 && (
                            <span className="block font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                              {alert.triggerCount}x fired
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {alert.status === "Active" ? (
                              <button
                                type="button"
                                disabled={busyId === alert.id}
                                onClick={() => handleToggleStatus(alert, "Paused")}
                                title="Pause alert"
                                aria-label={`Pause ${alert.symbol} alert`}
                                className="flex h-9 w-9 items-center justify-center border border-[#DDE8DF] text-[#788596] hover:bg-[#F3F4F6] disabled:opacity-50"
                              >
                                <Pause className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === alert.id}
                                onClick={() => handleToggleStatus(alert, "Active")}
                                title={alert.status === "Triggered" ? "Re-arm alert" : "Resume alert"}
                                aria-label={`Activate ${alert.symbol} alert`}
                                className="flex h-9 w-9 items-center justify-center border border-[#DDE8DF] text-[#35B83A] hover:bg-[#EAF7EB] disabled:opacity-50"
                              >
                                {alert.status === "Triggered" ? (
                                  <RotateCcw className="h-3.5 w-3.5" />
                                ) : (
                                  <Play className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}

                            <Link
                              href={terminalHref}
                              title="Open terminal"
                              aria-label={`Open ${alert.symbol} in terminal`}
                              className="flex h-9 w-9 items-center justify-center border border-[#DDE8DF] text-[#788596] hover:border-[#35B83A] hover:text-[#35B83A]"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>

                            <button
                              type="button"
                              disabled={busyId === alert.id}
                              onClick={() => handleDelete(alert)}
                              title="Delete alert"
                              aria-label={`Delete ${alert.symbol} alert`}
                              className="flex h-9 w-9 items-center justify-center border border-[#DDE8DF] text-[#788596] hover:border-[#C43D3D] hover:text-[#C43D3D] disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[#172B45]">Recent Triggered Notifications</h2>
              <p className="text-xs text-[#788596]">History of price threshold notifications dispatched to your account</p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#788596]">{alertEvents.length}</span>
          </div>

          {alertEvents.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#788596]">
              Triggered price alerts and test pushes will appear here.
            </div>
          ) : (
            <div className="divide-y divide-[#E7EFE8]">
              {alertEvents.map((event) => (
                <div
                  key={event.id}
                  className={cn(
                    "flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between",
                    !event.read && "bg-[#F2FAF3]"
                  )}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#172B45]">
                      <span>{event.title || "Price Alert"}</span>
                      {!event.read && <span className="text-[11px] font-medium text-[#248F29]">· Unread</span>}
                    </div>
                    <p className="text-xs text-[#788596]">{event.body}</p>
                    <p className="font-mono text-[11px] tabular-nums text-[#788596]">
                      {event.createdAt ? new Date(event.createdAt).toLocaleString() : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!event.read && (
                      <button
                        type="button"
                        onClick={() => markRead(event.id)}
                        className="flex min-h-9 items-center gap-1 rounded-lg border border-[#DDE8DF] bg-white px-3 text-[11px] font-medium text-[#263445] hover:bg-[#F0F8F2]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Mark Read</span>
                      </button>
                    )}
                    {event.link && event.link.startsWith("/") && (
                      <Link
                        href={event.link}
                        className="flex min-h-9 items-center gap-1 rounded-lg border border-[#DDE8DF] bg-white px-3 text-[11px] font-semibold text-[#172B45] hover:border-[#35B83A] hover:text-[#248F29]"
                      >
                        <span>Open Chart</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <CreatePriceAlertModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </AuthedLayout>
  );
}
