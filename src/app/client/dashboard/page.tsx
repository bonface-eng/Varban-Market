'use client';

import { useAccountMode } from "@/app/lib/use-account-mode";
import { usePositions } from "@/app/lib/use-positions";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Shield, TrendingUp, DollarSign, Activity, ArrowRight, Star } from "lucide-react";
import Link from "next/link";
import { useUser, useDoc, useFirestore, useCollection } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { clientCopy as c } from "@/app/lib/client-copy";
import { useMemo } from "react";
import { collection, query, limit } from "firebase/firestore";
import OnboardingTutorial from "@/components/dashboard/OnboardingTutorial";
import MarketNewsFeed from "@/components/dashboard/MarketNewsFeed";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/app/lib/utils";

export default function UserDashboard() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, formatNumber, locale } = useTranslation();
  const { mode: accountMode, balance, equity, profile, profileLoading } = useAccountMode();
  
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
  const dailyPL = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return closedPositions.reduce((total, position) => {
      return Number(position.closedAt || 0) >= startOfDay ? total + (Number(position.profit) || 0) : total;
    }, 0);
  }, [closedPositions]);

  const metrics = [
    { title: accountMode === "REAL" ? t("dashboard.balance") : t("wallet.practiceAllocation"), value: balance, icon: DollarSign, color: accountMode === "REAL" ? "text-[#16835B]" : "text-[#0055FF]" },
    { title: accountMode === "REAL" ? t("dashboard.equity") : t("wallet.practiceAllocation"), value: equity, icon: TrendingUp, color: "text-[#0A0A0A]" },
    { title: t("dashboard.openRisk"), value: openRisk, icon: Shield, color: "text-[#C43D3D]" },
    { title: t("dashboard.dailyPL"), value: dailyPL, icon: Activity, color: dailyPL >= 0 ? "text-[#16835B]" : "text-[#C43D3D]" }
  ];

  return (
    <AuthedLayout title={t("nav.dashboard")} subtitle={profile?.profile?.fullName ? m(locale, "welcomeBack", { name: profile.profile.fullName }) : m(locale, "welcomeAccount")}>
      <OnboardingTutorial />
      <div className="space-y-8">
        {accountMode === "DEMO" && <div className="bg-[#0055FF]/10 border border-[#0055FF] p-3 text-[10px] font-bold uppercase tracking-wider text-[#0055FF]">{t("dashboard.practiceNotice")}</div>}
        <div id="tour-metrics" className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {metrics.map((metric, idx) => (
            <Card key={idx} className="bg-white border-[#E4E4E4] p-4 flex flex-col justify-between shadow-sm">
              <div className="flex flex-row items-center justify-between mb-2">
                <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-widest">{metric.title}</span>
                <metric.icon className="w-3.5 h-3.5 text-[#6B7280]" />
              </div>
              {profileLoading || positionsLoading ? <Skeleton className="h-7 w-28" /> : (
                <span className={cn("text-xl font-mono font-bold", metric.color)}>
                  {metric.value < 0 ? "-" : ""}${formatNumber(Math.abs(metric.value || 0), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-8">
            <div id="tour-trades" className="space-y-4">
              <div className="flex justify-between items-center px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider">{t("dashboard.recentTrades")}</h3>
                <Link href="/client/history" className="text-[10px] font-bold text-[#0055FF] uppercase tracking-widest flex items-center">{t("dashboard.viewHistory")} <ArrowRight className="ml-1 w-3 h-3" /></Link>
              </div>
              <Card className="bg-white border-[#E4E4E4] shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead><tr className="bg-[#F7F7F5] border-b border-[#E4E4E4]">
                      <th className="p-3 text-[9px] font-bold text-[#6B7280] uppercase">{t("tables.reference")}</th>
                      <th className="p-3 text-[9px] font-bold text-[#6B7280] uppercase">{t("tables.instrument")}</th>
                      <th className="p-3 text-[9px] font-bold text-[#6B7280] uppercase">{t("tables.type")}</th>
                      <th className="p-3 text-[9px] font-bold text-[#6B7280] uppercase text-right">{t("tables.stake")}</th>
                      <th className="p-3 text-[9px] font-bold text-[#6B7280] uppercase text-right">{t("tables.outcome")}</th>
                    </tr></thead>
                    <tbody className="divide-y divide-[#E4E4E4] text-xs font-mono">
                      {tradesLoading ? [1, 2, 3].map(i => <tr key={i}><td className="p-3"><Skeleton className="h-4 w-16" /></td><td className="p-3"><Skeleton className="h-4 w-20" /></td><td className="p-3"><Skeleton className="h-4 w-12" /></td><td className="p-3 text-right"><Skeleton className="h-4 w-16 ml-auto" /></td><td className="p-3 text-right"><Skeleton className="h-4 w-16 ml-auto" /></td></tr>)
                        : recentTrades.length === 0 ? <tr><td colSpan={5} className="p-8 text-center text-[#6B7280] uppercase tracking-widest font-bold opacity-30">{c(locale, "noContracts")}</td></tr>
                        : recentTrades.map((trade: any) => <tr key={trade.id} className="hover:bg-[#F7F7F5]">
                          <td className="p-3 text-[#6B7280]">{String(trade.id).slice(0, 8).toUpperCase()}</td>
                          <td className="p-3 font-bold">{trade.instrument}</td>
                          <td className="p-3"><span className={cn("px-1 py-0.5 border text-[9px] font-bold", trade.vector === "CALL" || trade.vector === "BUY" ? "border-[#16835B] text-[#16835B]" : "border-[#C43D3D] text-[#C43D3D]")}>{trade.vector}</span></td>
                          <td className="p-3 text-right">${formatNumber(trade.stake || 0, { minimumFractionDigits: 2 })}</td>
                          <td className={cn("p-3 text-right font-bold", (trade.profit || 0) >= 0 ? "text-[#16835B]" : "text-[#C43D3D]")}>{(trade.profit || 0) >= 0 ? "+" : "-"}${formatNumber(Math.abs(trade.profit || 0), { minimumFractionDigits: 2 })}</td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
            <div id="tour-watchlist" className="space-y-4">
              <div className="flex justify-between items-center px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider">{t("dashboard.watchlist")}</h3>
                <Link href="/client/watchlist" className="text-[10px] font-bold text-[#0055FF] uppercase tracking-widest flex items-center">{t("dashboard.manageWatchlist")} <Star className="ml-1 w-3 h-3" /></Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {watchlistLoading ? [1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full" />)
                  : !watchlist?.length ? <p className="text-xs text-[#6B7280] text-center p-8 border border-dashed border-[#E4E4E4] col-span-full uppercase font-bold tracking-widest opacity-30">{t("dashboard.emptyWatchlist")}</p>
                  : watchlist.map((item: any) => <Link href={`/client/terminal?symbol=${encodeURIComponent(item.symbol)}`} key={item.symbol} className="bg-white border border-[#E4E4E4] p-4 flex justify-between items-center shadow-sm hover:border-[#0055FF] transition-colors cursor-pointer group">
                    <div><span className="text-[11px] font-mono font-bold block group-hover:text-[#0055FF] transition-colors">{item.symbol}</span><span className="text-[9px] text-[#6B7280] uppercase tracking-tighter">{t("common.active")}</span></div>
                    <div className="text-right"><span className="text-[10px] font-mono font-bold block text-[#16835B]">{m(locale, "statusOnline").toUpperCase()}</span><span className="text-[8px] font-bold uppercase tracking-widest text-[#0055FF]">{t("dashboard.viewTerminal")} &rarr;</span></div>
                  </Link>)}
              </div>
            </div>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div id="tour-market-news"><MarketNewsFeed /></div>
            <Card id="tour-platform-integrity" className="bg-white text-[#0A0A0A] p-6 shadow-sm border border-[#E4E4E4] border-b-4 border-b-[#0055FF]">
              <div className="flex items-center space-x-2 text-[#0055FF] mb-4"><Shield className="w-5 h-5" /><h3 className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]">{t("dashboard.integrityTitle")}</h3></div>
              <p className="text-[11px] text-[#6B7280] leading-relaxed">{t("dashboard.integrityDesc")}</p>
              <div className="mt-4 pt-4 border-t border-[#F7F7F5] flex justify-between items-center"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280]">{t("common.status")}:</span><span className="text-[10px] font-mono font-bold text-[#16835B]">{m(locale, "statusOperational").toUpperCase()}</span></div>
            </Card>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}
