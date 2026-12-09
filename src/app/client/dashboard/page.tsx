'use client';

import { useAccountMode } from "@/app/lib/use-account-mode";
import { usePositions } from "@/app/lib/use-positions";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import {
  Shield,
  ArrowRight,
  Star,
  ArrowDown,
  ArrowUp,
  ArrowLeftRight,
  ArrowUpRight,
  Plus,
  CheckCircle2,
  CircleAlert,
} from "lucide-react";
import Link from "next/link";
import { useUser, useFirestore, useCollection } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { clientCopy as c } from "@/app/lib/client-copy";
import { useMemo, useState } from "react";
import { collection, query, limit } from "firebase/firestore";
import MarketNewsFeed from "@/components/dashboard/MarketNewsFeed";
import { Skeleton } from "@/components/ui/skeleton";
import Reveal from "@/components/ui/reveal";
import { cn } from "@/app/lib/utils";

type EquityRangeDays = 7 | 30 | 90;

export default function UserDashboard() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, formatNumber, locale } = useTranslation();
  const { mode: accountMode, balance, equity, profile, profileLoading } = useAccountMode();
  const [equityRange, setEquityRange] = useState<EquityRangeDays>(30);

  const watchlistQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(collection(db, `users/${user.uid}/watchlist`), limit(6));
  }, [db, user]);

  const { data: watchlist, loading: watchlistLoading } = useCollection<any>(watchlistQuery);
  const { all: allPositions, open: openPositions, closed: closedPositions, loading: positionsLoading } = usePositions(accountMode);
  const recentTrades = allPositions.slice(0, 5);
  const tradesLoading = positionsLoading;

  const openRisk = useMemo(
    () => openPositions.reduce((total, position) => total + Math.max(0, Number(position.stake) || 0), 0),
    [openPositions]
  );
  const freeMargin = useMemo(() => Math.max(0, Number(balance || 0) - openRisk), [balance, openRisk]);

  const dailyPL = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return closedPositions.reduce((total, position) => {
      return Number(position.closedAt || 0) >= startOfDay ? total + (Number(position.profit) || 0) : total;
    }, 0);
  }, [closedPositions]);

  const equitySeries = useMemo(() => {
    const cutoff = Date.now() - equityRange * 24 * 60 * 60 * 1000;
    const closedInRange = [...closedPositions]
      .filter((position) => Number(position.closedAt || 0) >= cutoff)
      .sort((a, b) => Number(a.closedAt || 0) - Number(b.closedAt || 0));

    if (closedInRange.length < 2) return [];

    const totalRangeDelta = closedInRange.reduce((sum, item) => sum + (Number(item.profit) || 0), 0);
    let running = Number(equity || 0) - totalRangeDelta;
    const points = [{ time: Number(closedInRange[0].closedAt || cutoff), value: running }];
    for (const item of closedInRange) {
      running += Number(item.profit) || 0;
      points.push({ time: Number(item.closedAt || Date.now()), value: running });
    }
    return points;
  }, [closedPositions, equity, equityRange]);

  const equityChartPath = useMemo(() => {
    if (equitySeries.length < 2) return null;
    const width = 640;
    const height = 190;
    const padX = 12;
    const padY = 18;
    const values = equitySeries.map((point) => point.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(max - min, 1);

    const coords = equitySeries.map((point, index) => {
      const x = padX + (index / (equitySeries.length - 1)) * (width - padX * 2);
      const y = height - padY - ((point.value - min) / span) * (height - padY * 2);
      return { x, y };
    });

    const line = coords.map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
    const area = `${line} L${coords[coords.length - 1].x.toFixed(1)},${height - padY} L${coords[0].x.toFixed(1)},${height - padY} Z`;
    return { line, area, width, height };
  }, [equitySeries]);

  const modeLabel = accountMode === "REAL" ? t("workspace.menu.live") : t("workspace.menu.demo");

  const metrics = [
    {
      title: `${t("dashboard.equity")}, ${modeLabel}`,
      value: equity,
      caption: openPositions.length > 0 ? `${openPositions.length} active position${openPositions.length === 1 ? "" : "s"}` : "No open positions",
      color: "text-[#172B45]",
      signed: false,
    },
    {
      title: accountMode === "REAL" ? t("dashboard.balance") : t("wallet.practiceAllocation"),
      value: balance,
      caption: `${modeLabel} account USD`,
      color: "text-[#172B45]",
      signed: false,
    },
    {
      title: t("dashboard.dailyPL"),
      value: dailyPL,
      caption: `${closedPositions.length} settled trade${closedPositions.length === 1 ? "" : "s"}`,
      color: dailyPL > 0 ? "text-[#248F29]" : dailyPL < 0 ? "text-[#DC2626]" : "text-[#172B45]",
      signed: true,
    },
    {
      title: "Free margin",
      value: freeMargin,
      caption: `${t("dashboard.openRisk")}: $${formatNumber(openRisk, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: "text-[#172B45]",
      signed: false,
    },
  ];

  const verificationStatus = String(profile?.status?.verificationStatus || "Not Verified");
  const verificationRequired = verificationStatus !== "Verified";
  const displayName =
    profile?.profile?.fullName?.trim() ||
    [profile?.profile?.firstName, profile?.profile?.lastName].filter(Boolean).join(" ").trim() ||
    user?.displayName?.trim() ||
    (accountMode === "DEMO" ? "Demo Trader" : "Trader");

  const nowHour = new Date().getHours();
  const greetingPrefix = nowHour < 12 ? "Good morning" : nowHour < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(new Date());

  return (
    <AuthedLayout
      title={t("nav.dashboard")}
      subtitle={profile?.profile?.fullName ? m(locale, "welcomeBack", { name: profile.profile.fullName }) : m(locale, "welcomeAccount")}
    >
      <div className="space-y-5 lg:space-y-6">
        <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#172B45] sm:text-[26px]">
              {greetingPrefix}, {displayName}
            </h2>
            <p className="mt-1 text-[13px] text-[#788596]">
              {today} summary.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <Link
              href="/client/wallet?tab=deposit"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#35B83A] px-4 text-xs font-semibold text-white transition hover:bg-[#2CA331] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2"
            >
              <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{t("nav.deposit")}</span>
            </Link>
            <Link
              href="/client/wallet?tab=withdraw"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DDE8DF] bg-white px-4 text-xs font-semibold text-[#172B45] transition hover:border-[#B9E2BD] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2"
            >
              <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{t("nav.withdraw")}</span>
            </Link>
            <Link
              href="/client/exchange"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DDE8DF] bg-white px-4 text-xs font-semibold text-[#172B45] transition hover:border-[#B9E2BD] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2"
            >
              <ArrowLeftRight aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Transfer</span>
            </Link>
            <Link
              href="/client/terminal"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DDE8DF] bg-white px-4 text-xs font-semibold text-[#172B45] transition hover:border-[#B9E2BD] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2"
            >
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Open WebTrader</span>
            </Link>
          </div>
        </section>

        {verificationRequired && (
          <section
            className="flex flex-col gap-3.5 rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4"
            aria-label="Identity verification status"
          >
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FCE4E6] text-[#DC2626]">
                <CircleAlert aria-hidden="true" className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-[13px] font-semibold text-[#172B45]">Verify your identity</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                  Trading is active. Verify your ID to unlock live withdrawals ({verificationStatus}).
                </p>
              </div>
            </div>
            <Link
              href="/client/account?tab=verification"
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white transition hover:bg-[#B91C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2"
            >
              Verify identity
            </Link>
          </section>
        )}

        <section aria-label="Account metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {metrics.map((metric, idx) => (
            <Reveal key={idx} delayMs={idx * 40} className="h-full">
              <Card className="flex h-full min-h-[124px] flex-col justify-between rounded-xl border-[#DDE8DF] bg-white px-4 py-4 shadow-none transition-colors sm:min-h-[138px] sm:px-5">
                <span className="line-clamp-2 text-[11px] font-medium leading-snug text-[#788596] sm:text-xs">
                  {metric.title}
                </span>
                {profileLoading || positionsLoading ? (
                  <Skeleton className="mt-2.5 h-7 w-24 sm:w-28" />
                ) : (
                  <div className="min-w-0 pt-2">
                    <span className={cn("block break-words text-lg font-bold tracking-tight tabular-nums sm:text-[21px]", metric.color)}>
                      {metric.signed && metric.value > 0 ? "+" : metric.value < 0 ? "-" : ""}${formatNumber(Math.abs(metric.value || 0), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="mt-1.5 block truncate text-[10px] text-[#788596] sm:text-[11px]">{metric.caption}</span>
                  </div>
                )}
              </Card>
            </Reveal>
          ))}
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="min-w-0 space-y-5 xl:col-span-8">
            <Card className="rounded-xl border-[#DDE8DF] bg-white p-5 shadow-none">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#172B45]">Equity</h3>
                <div className="inline-flex items-center gap-1" role="group" aria-label="Equity history range">
                  {([7, 30, 90] as EquityRangeDays[]).map((days) => (
                    <button
                      key={days}
                      type="button"
                      aria-pressed={equityRange === days}
                      onClick={() => setEquityRange(days)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                        equityRange === days
                          ? "bg-[#E7F7E8] text-[#248F29]"
                          : "text-[#788596] hover:bg-[#F2FAF3] hover:text-[#263445]"
                      )}
                    >
                      {days}D
                    </button>
                  ))}
                </div>
              </div>

              {positionsLoading ? (
                <div className="mt-5">
                  <Skeleton className="h-48 w-full" />
                </div>
              ) : equityChartPath ? (
                <div className="mt-4">
                  <svg
                    viewBox={`0 0 ${equityChartPath.width} ${equityChartPath.height}`}
                    className="h-48 w-full overflow-visible"
                    role="img"
                    aria-label={`Equity history over ${equityRange} days`}
                  >
                    <defs>
                      <linearGradient id="vm-equity-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#35B83A" stopOpacity="0.20" />
                        <stop offset="100%" stopColor="#35B83A" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path d={equityChartPath.area} fill="url(#vm-equity-fill)" />
                    <path d={equityChartPath.line} fill="none" stroke="#35B83A" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              ) : (
                <div className="flex min-h-[210px] flex-col items-center justify-center px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-[#263445]">No equity history yet</p>
                  <p className="mt-1 text-xs text-[#788596]">
                    Complete trades in your {modeLabel.toLowerCase()} account to chart equity.
                  </p>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden rounded-xl border-[#DDE8DF] bg-white shadow-none">
              <div className="flex items-center justify-between gap-3 border-b border-[#DDE8DF] px-4 py-4 sm:px-5">
                <div>
                  <h3 className="text-sm font-semibold text-[#172B45]">{t("dashboard.recentTrades")}</h3>
                  <p className="mt-0.5 text-xs text-[#788596]">Your latest trading activity</p>
                </div>
                <Link
                  href="/client/history"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-[#248F29] transition hover:bg-[#E7F7E8]"
                >
                  {t("dashboard.viewHistory")}
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#DDE8DF] bg-[#F7FBF8]">
                      <th className="px-4 py-3 text-[11px] font-semibold text-[#788596]">{t("tables.reference")}</th>
                      <th className="px-4 py-3 text-[11px] font-semibold text-[#788596]">{t("tables.instrument")}</th>
                      <th className="px-4 py-3 text-[11px] font-semibold text-[#788596]">{t("tables.type")}</th>
                      <th className="px-4 py-3 text-right text-[11px] font-semibold text-[#788596]">{t("tables.stake")}</th>
                      <th className="px-4 py-3 text-right text-[11px] font-semibold text-[#788596]">{t("tables.outcome")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7EFE8] text-xs">
                    {tradesLoading ? (
                      [1, 2, 3].map((i) => (
                        <tr key={i}>
                          <td className="px-4 py-3"><Skeleton className="h-4 w-16" /></td>
                          <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                          <td className="px-4 py-3"><Skeleton className="h-4 w-12" /></td>
                          <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-4 w-16" /></td>
                          <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-4 w-16" /></td>
                        </tr>
                      ))
                    ) : recentTrades.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#788596]">
                          {c(locale, "noContracts")}
                        </td>
                      </tr>
                    ) : (
                      recentTrades.map((trade: any) => (
                        <tr key={trade.id} className="transition-colors hover:bg-[#F7FBF8]">
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#788596]">
                            {String(trade.id).slice(0, 8).toUpperCase()}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#172B45]">{trade.instrument}</td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold",
                                trade.vector === "CALL" || trade.vector === "BUY"
                                  ? "border-[#B9E5BC] bg-[#E7F7E8] text-[#248F29]"
                                  : "border-[#F3D1D4] bg-[#FDF2F3] text-[#DC2626]"
                              )}
                            >
                              {trade.vector}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[#263445]">
                            ${formatNumber(trade.stake || 0, { minimumFractionDigits: 2 })}
                          </td>
                          <td
                            className={cn(
                              "whitespace-nowrap px-4 py-3 text-right font-mono font-semibold",
                              (trade.profit || 0) >= 0 ? "text-[#248F29]" : "text-[#DC2626]"
                            )}
                          >
                            {(trade.profit || 0) >= 0 ? "+" : "-"}${formatNumber(Math.abs(trade.profit || 0), { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="rounded-xl border-[#DDE8DF] bg-white p-5 shadow-none">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#172B45]">{t("dashboard.watchlist")}</h3>
                  <p className="mt-0.5 text-xs text-[#788596]">Markets you follow</p>
                </div>
                <Link
                  href="/client/watchlist"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#248F29] transition hover:bg-[#E7F7E8]"
                >
                  {t("dashboard.manageWatchlist")}
                  <Star aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {watchlistLoading ? (
                  [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 w-full" />)
                ) : !watchlist?.length ? (
                  <p className="col-span-full rounded-lg border border-dashed border-[#DDE8DF] p-8 text-center text-xs text-[#788596]">
                    {t("dashboard.emptyWatchlist")}
                  </p>
                ) : (
                  watchlist.map((item: any) => (
                    <Link
                      href={`/client/terminal?symbol=${encodeURIComponent(item.symbol)}`}
                      key={item.symbol}
                      className="group flex min-h-16 items-center justify-between rounded-xl border border-[#DDE8DF] bg-white px-4 py-3 transition-colors hover:border-[#A8DFAF] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]"
                    >
                      <span>
                        <span className="block font-mono text-xs font-semibold text-[#172B45] group-hover:text-[#248F29]">
                          {item.symbol}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[#788596]">{t("common.active")}</span>
                      </span>
                      <span className="text-xs font-medium text-[#248F29]">{t("dashboard.viewTerminal")} →</span>
                    </Link>
                  ))
                )}
              </div>
            </Card>
          </div>

          <aside className="space-y-5 xl:col-span-4">
            <Card className="rounded-xl border-[#DDE8DF] bg-white p-5 shadow-none">
              <h3 className="text-sm font-semibold text-[#172B45]">Quick Actions</h3>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: t("nav.deposit"), href: "/client/wallet?tab=deposit", Icon: ArrowDown },
                  { label: t("nav.withdraw"), href: "/client/wallet?tab=withdraw", Icon: ArrowUp },
                  { label: "Transfer", href: "/client/exchange", Icon: ArrowLeftRight },
                  { label: "Account settings", href: "/client/account", Icon: Plus },
                ].map(({ label, href, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-xl border border-[#E6EFE8] bg-[#FCFDFC] px-3 py-3.5 text-center text-xs font-semibold text-[#172B45] transition hover:border-[#B6E2BA] hover:bg-[#F2FAF3] hover:text-[#248F29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]"
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 text-[#263445]" />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            </Card>

            <MarketNewsFeed />

            <Card className="rounded-xl border-[#DDE8DF] bg-white p-5 shadow-none">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E7F7E8] text-[#35B83A]">
                  <Shield aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#172B45]">{t("dashboard.integrityTitle")}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#788596]">{t("dashboard.integrityDesc")}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#E7EFE8] pt-3">
                <span className="text-xs text-[#788596]">{t("common.status")}</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#248F29]">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-[#35B83A]" />
                  {m(locale, "statusOperational")}
                </span>
              </div>
            </Card>
          </aside>
        </section>
      </div>
    </AuthedLayout>
  );
}
