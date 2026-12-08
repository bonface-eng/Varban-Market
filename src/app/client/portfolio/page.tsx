"use client";

import { useAccountMode } from "@/app/lib/use-account-mode";
import { usePositions } from "@/app/lib/use-positions";
import { useMemo } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Briefcase, TrendingUp, PieChart, Activity } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import PageTutorial, { TutorialStep } from "@/components/shared/PageTutorial";
import { Skeleton } from "@/components/ui/skeleton";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function PortfolioPage() {
  const { t, formatNumber, locale } = useTranslation();
  const { profileLoading, mode: accountMode, equity } = useAccountMode();
  const { open: positions, closed, loading: positionsLoading } = usePositions(accountMode);

  const openRisk = useMemo(
    () => positions.reduce((total, position) => total + Math.max(0, Number(position.stake) || 0), 0),
    [positions]
  );
  const allocations = useMemo(() => {
    const totals = positions.reduce((result, position) => {
      const symbol = position.instrument || "Other";
      result[symbol] = (result[symbol] || 0) + Math.max(0, Number(position.stake) || 0);
      return result;
    }, {} as Record<string, number>);
    return Object.entries(totals).map(([instrument, value]) => ({ instrument, value, share: openRisk > 0 ? value / openRisk * 100 : 0 }))
      .sort((a, b) => b.value - a.value);
  }, [positions, openRisk]);

  const performance = useMemo(() => {
    const sorted = [...closed].sort((a, b) => Number(a.closedAt || a.timestamp || 0) - Number(b.closedAt || b.timestamp || 0));
    let cumulative = 0;
    return sorted.map(position => {
      cumulative += Number(position.profit) || 0;
      return cumulative;
    });
  }, [closed]);

  const chartPoints = useMemo(() => {
    if (performance.length < 2) return "";
    const min = Math.min(0, ...performance);
    const max = Math.max(0, ...performance);
    const range = max - min || 1;
    return performance.map((value, index) => {
      const x = 12 + (index / (performance.length - 1)) * 576;
      const y = 184 - ((value - min) / range) * 168;
      return `${x},${y}`;
    }).join(" ");
  }, [performance]);

  const tutorialSteps: TutorialStep[] = [
    { selector: "#tour-portfolio-stats", title: c(locale, "portfolioSummary"), description: c(locale, "portfolioSummaryDesc") },
    { selector: "#tour-asset-allocation", title: c(locale, "assetDistribution"), description: c(locale, "assetDistributionDesc") },
    { selector: "#tour-performance-curve", title: c(locale, "growthProgress"), description: c(locale, "growthProgressDesc") }
  ];

  const stats = [
    { label: t("wallet.equity"), value: equity, icon: Briefcase, prefix: "$" },
    { label: t("pages.totalStake"), value: openRisk, icon: TrendingUp, prefix: "$" },
    { label: t("nav.positions"), value: positions.length, icon: PieChart, prefix: "" },
    { label: t("pages.riskLimit"), value: openRisk > 0 ? t("common.active") : t("common.stable"), icon: Activity, prefix: "" }
  ];

  return (
    <AuthedLayout title={t("pages.portfolioTitle")}>
      <PageTutorial steps={tutorialSteps} storageKey="varban_portfolio_tutorial" />
      <div id="tour-portfolio-stats" className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <Card key={index} className="bg-white border-[#E4E4E4] p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280]">{stat.label}</span>
              <stat.icon className="h-3.5 w-3.5 text-[#0055FF]" />
            </div>
            <div className="text-xl font-mono font-bold">
              {profileLoading || positionsLoading ? <Skeleton className="h-7 w-28" /> :
                typeof stat.value === "number" ? `${stat.prefix}${formatNumber(stat.value, { minimumFractionDigits: 2 })}` : stat.value}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Card id="tour-asset-allocation" className="border-[#E4E4E4] bg-white p-6 shadow-sm">
          <div className="mb-5 border-b border-[#E4E4E4] pb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider">{t("pages.assetAllocation")}</h3>
            <p className="mt-1 text-xs text-[#6B7280]">{c(locale, "assetDistributionDesc")}</p>
          </div>
          {positionsLoading ? <div className="space-y-4">{[1, 2, 3].map(item => <Skeleton key={item} className="h-8 w-full" />)}</div>
            : allocations.length === 0 ? <div className="flex h-48 items-center justify-center text-center text-xs text-[#6B7280]">{c(locale, "noContracts")}</div>
            : <div className="space-y-5">
              {allocations.map(item => (
                <div key={item.instrument}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[#344054]">{item.instrument}</span>
                    <span className="shrink-0 font-mono text-[#667085]">${formatNumber(item.value, { minimumFractionDigits: 2 })} · {formatNumber(item.share, { maximumFractionDigits: 1 })}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F2F4F7]">
                    <div className="h-full rounded-full bg-[#0055FF]" style={{ width: `${Math.min(100, item.share)}%` }} />
                  </div>
                </div>
              ))}
              <div className="border-t border-[#E4E4E4] pt-3 text-xs text-[#667085]">{t("pages.totalStake")}: <strong className="font-mono text-[#101828]">${formatNumber(openRisk, { minimumFractionDigits: 2 })}</strong></div>
            </div>}
        </Card>

        <Card id="tour-performance-curve" className="border-[#E4E4E4] bg-white p-6 shadow-sm">
          <div className="mb-5 border-b border-[#E4E4E4] pb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider">{t("pages.performanceCurve")}</h3>
            <p className="mt-1 text-xs text-[#6B7280]">{c(locale, "growthProgressDesc")}</p>
          </div>
          {positionsLoading ? <Skeleton className="h-48 w-full" />
            : performance.length < 2 ? <div className="flex h-48 items-center justify-center text-center text-xs text-[#6B7280]">{c(locale, "archiveEmpty")}</div>
            : <div className="h-48 w-full">
              <svg viewBox="0 0 600 200" role="img" aria-label={c(locale, "growthProgress")} className="h-full w-full overflow-visible">
                <line x1="12" y1="184" x2="588" y2="184" stroke="#E4E7EC" strokeWidth="1" />
                <line x1="12" y1="100" x2="588" y2="100" stroke="#EEF0F3" strokeWidth="1" strokeDasharray="4 4" />
                <polyline points={chartPoints} fill="none" stroke="#0055FF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="mt-2 flex items-center justify-between text-[10px] text-[#667085]">
                <span>{c(locale, "historyTitle")}</span>
                <span className="font-mono font-semibold text-[#101828]">{performance[performance.length - 1] < 0 ? "-" : "+"}${formatNumber(Math.abs(performance[performance.length - 1]), { minimumFractionDigits: 2 })}</span>
              </div>
            </div>}
        </Card>
      </div>
    </AuthedLayout>
  );
}
