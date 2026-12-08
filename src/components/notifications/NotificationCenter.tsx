'use client';

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CheckCheck,
  Settings2,
  ShieldCheck,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { collection, doc, query, updateDoc } from "firebase/firestore";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { cn } from "@/app/lib/utils";

type NotificationRecord = {
  id: string;
  type?: string;
  category?: string;
  source?: string;
  title?: string;
  body?: string;
  link?: string;
  read?: boolean;
  createdAt?: number | { toMillis?: () => number; seconds?: number };
};

type NotificationTab = "all" | "trading" | "account" | "wallet";
type NotificationCategory = Exclude<NotificationTab, "all">;

const categoryMeta: Record<NotificationCategory, { label: string; Icon: LucideIcon; iconClass: string }> = {
  trading: { label: "Trading", Icon: ArrowUpRight, iconClass: "bg-[#E8F5ED] text-[#168653]" },
  account: { label: "Account", Icon: ShieldCheck, iconClass: "bg-[#EAF1FB] text-[#3569A8]" },
  wallet: { label: "Wallet", Icon: Wallet, iconClass: "bg-[#F1EDFA] text-[#7555A6]" },
};

function categoryOf(item: NotificationRecord): NotificationCategory {
  const value = [item.category, item.type, item.source, item.title, item.body]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/deposit|withdraw|wallet|payment|mpesa|payout|transfer|settlement|funding/.test(value)) return "wallet";
  if (/trade|order|position|execution|contract|market|price|stop.?loss|take.?profit|liquidat/.test(value)) return "trading";
  return "account";
}

function timestampOf(value: NotificationRecord["createdAt"]): number {
  if (typeof value === "number") return value;
  if (value && typeof value.toMillis === "function") return value.toMillis();
  if (value && typeof value.seconds === "number") return value.seconds * 1000;
  return 0;
}

function timeLabel(value: NotificationRecord["createdAt"]) {
  const timestamp = timestampOf(value);
  if (!timestamp) return "Recently";
  const delta = Math.max(0, Date.now() - timestamp);
  if (delta < 60_000) return "Just now";
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m ago`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotificationCenter() {
  const { user } = useUser();
  const db = useFirestore();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<NotificationTab>("all");

  const notificationsQuery = useMemo(() => {
    if (!db || !user?.uid) return null;
    return query(collection(db, `users/${user.uid}/notifications`));
  }, [db, user?.uid]);
  const { data, loading } = useCollection<NotificationRecord>(notificationsQuery);

  const notifications = useMemo(
    () => [...(data || [])].sort((a, b) => timestampOf(b.createdAt) - timestampOf(a.createdAt)),
    [data]
  );
  const visible = useMemo(
    () => tab === "all" ? notifications : notifications.filter(item => categoryOf(item) === tab),
    [notifications, tab]
  );
  const unreadCount = notifications.filter(item => item.read !== true).length;
  const unreadByCategory = useMemo(() => ({
    trading: notifications.filter(item => item.read !== true && categoryOf(item) === "trading").length,
    account: notifications.filter(item => item.read !== true && categoryOf(item) === "account").length,
    wallet: notifications.filter(item => item.read !== true && categoryOf(item) === "wallet").length,
  }), [notifications]);

  const markRead = async (item: NotificationRecord) => {
    if (!db || !user?.uid || !item.id || item.read === true) return;
    await updateDoc(doc(db, `users/${user.uid}/notifications`, item.id), { read: true }).catch(error => {
      console.error("Could not mark notification as read:", error);
    });
  };

  const markAllRead = async () => {
    if (!db || !user?.uid) return;
    const unread = notifications.filter(item => item.read !== true && item.id);
    await Promise.all(unread.map(item =>
      updateDoc(doc(db, `users/${user.uid}/notifications`, item.id), { read: true })
    )).catch(error => console.error("Could not mark all notifications as read:", error));
  };

  const tabs: { id: NotificationTab; label: string; count?: number }[] = [
    { id: "all", label: "All" },
    { id: "trading", label: "Trading", count: unreadByCategory.trading },
    { id: "account", label: "Account", count: unreadByCategory.account },
    { id: "wallet", label: "Wallet", count: unreadByCategory.wallet },
  ];

  return (
    <div className="relative z-[220]">
      <button
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(value => !value)}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#344054] transition hover:border-[#C9D2DF] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#98A2B3]"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-[#D92D20] px-1 text-[9px] font-bold leading-none text-white tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close notifications"
            className="fixed inset-0 z-[210] cursor-default bg-[#101828]/10"
            onClick={() => setOpen(false)}
          />
          <section
            role="dialog"
            aria-label="Notifications"
            className="fixed left-1/2 top-[calc(50%+2rem)] z-[220] flex max-h-[min(70dvh,38rem)] w-[calc(100vw-2rem)] max-w-[28rem] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-[#E4E7EC] bg-white text-[#101828] shadow-[0_18px_55px_rgba(16,24,40,.18)] sm:absolute sm:left-auto sm:top-full sm:right-0 sm:mt-3 sm:max-h-[min(38rem,calc(100dvh-6rem))] sm:w-[min(24rem,calc(100vw-2rem))] sm:max-w-none sm:translate-x-0 sm:translate-y-0"
          >
            <header className="flex items-center justify-between border-b border-[#EAECF0] px-3 py-3 sm:px-4 sm:py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold tracking-[-0.01em] text-[#101828]">Notifications</h2>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[#EAF1FB] px-2 py-0.5 text-[10px] font-semibold text-[#3569A8]">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[10px] leading-4 text-[#667085] sm:mt-1 sm:text-[11px]">Stay updated on your account and trading activity.</p>
              </div>
              <div className="ml-3 flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={unreadCount === 0}
                  className="flex min-h-8 items-center gap-1.5 rounded-md px-2 text-[10px] font-semibold text-[#3569A8] transition hover:bg-[#F2F6FC] disabled:cursor-not-allowed disabled:text-[#98A2B3]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Mark all read</span>
                </button>
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#667085] transition hover:bg-[#F2F4F7] hover:text-[#101828] sm:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            <nav aria-label="Notification categories" className="grid grid-cols-4 gap-1 border-b border-[#EAECF0] px-2.5 py-1.5 sm:px-3 sm:py-2">
              {tabs.map(item => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "flex min-h-8 items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-medium transition sm:min-h-9 sm:px-1.5 sm:text-[11px]",
                    tab === item.id ? "bg-[#F2F4F7] text-[#101828]" : "text-[#667085] hover:bg-[#F8F9FB] hover:text-[#344054]"
                  )}
                >
                  {item.label}
                  {item.count ? <span className="text-[9px] tabular-nums text-[#667085]">{item.count}</span> : null}
                </button>
              ))}
            </nav>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {loading ? (
                <div className="px-4 py-12 text-center text-xs text-[#667085]">Loading notifications…</div>
              ) : visible.length === 0 ? (
                <div className="flex min-h-56 flex-col items-center justify-center px-6 py-12 text-center">
                  <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F4F7]">
                    <Bell className="h-5 w-5 text-[#98A2B3]" aria-hidden="true" />
                  </span>
                  <p className="text-xs font-semibold text-[#344054]">You're all caught up</p>
                  <p className="mt-1 max-w-[15rem] text-[11px] leading-5 text-[#667085]">
                    {tab === "all" ? "New account, trading and wallet updates will appear here." : `New ${tab} notifications will appear here.`}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#F0F2F5]">
                  <li className="bg-[#FAFBFC] px-4 py-2">
                    <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">
                      {tab === "all" ? "Recent activity" : `${tab} activity`}
                    </p>
                  </li>
                  {visible.slice(0, 40).map(item => {
                    const category = categoryOf(item);
                    const meta = categoryMeta[category];
                    const Icon = meta.Icon;
                    const href = item.link?.startsWith("/") ? item.link : "/client/alerts";
                    return (
                      <li key={item.id}>
                        <Link
                          href={href}
                          onClick={() => { void markRead(item); setOpen(false); }}
                          className={cn(
                            "group flex gap-2.5 px-3 py-2.5 transition hover:bg-[#F8FAFC] sm:gap-3 sm:px-4 sm:py-3.5",
                            item.read !== true && "bg-[#F7F9FD]"
                          )}
                        >
                          <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", meta.iconClass)}>
                            <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-xs font-semibold leading-5 text-[#1D2939]">
                                  {item.title || (category === "trading" ? "Trading activity" : category === "wallet" ? "Wallet update" : "Account update")}
                                </span>
                                {item.read !== true && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2674C7]" aria-label="Unread" />}
                              </span>
                              <span className="shrink-0 pt-0.5 text-[10px] text-[#98A2B3]">{timeLabel(item.createdAt)}</span>
                            </span>
                            {item.body && (
                              <span className="mt-1 line-clamp-2 block text-[11px] leading-[1.55] text-[#667085]">
                                {item.body}
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <footer className="flex items-center justify-between border-t border-[#EAECF0] bg-white px-3 py-2.5 sm:px-4 sm:py-3">
              <Link
                href="/client/alerts"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold text-[#3569A8] transition hover:text-[#204E83] hover:underline"
              >
                View notification history
              </Link>
              <Link
                href="/client/account?tab=alerts"
                onClick={() => setOpen(false)}
                aria-label="Notification preferences"
                title="Notification preferences"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#667085] transition hover:bg-[#F2F4F7] hover:text-[#101828]"
              >
                <Settings2 className="h-4 w-4" />
              </Link>
            </footer>
          </section>
        </>
      )}
    </div>
  );
}
