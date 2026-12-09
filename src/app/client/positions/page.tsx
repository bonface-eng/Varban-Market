"use client";

import { useMemo } from "react";
import { usePositions } from "@/app/lib/use-positions";
import { useAccountMode } from "@/app/lib/use-account-mode";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Target, Activity, ShieldAlert, Clock, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/app/lib/i18n-context";
import { cn } from "@/app/lib/utils";

function dateLabel(value: unknown) {
  const time = typeof value === "number" ? value : value instanceof Date ? value.getTime() : 0;
  return time > 0 ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(time)) : "—";
}

export default function ActivePositionsPage() {
  const { t, formatNumber, locale } = useTranslation();
  const { mode: accountMode } = useAccountMode();
  const { all, open: positions, pending, closed, loading, error } = usePositions(accountMode);

  const totalStake = useMemo(() => positions.reduce((acc, pos: any) => acc + Number(pos.stake || 0), 0), [positions]);
  const closedPnl = useMemo(() => closed.reduce((acc, pos: any) => acc + Number(pos.profit ?? pos.pnl ?? 0), 0), [closed]);

  return (
    <AuthedLayout title={t('nav.positions')} subtitle={`${accountMode === 'DEMO' ? 'Practice' : 'Real'} positions and trade history`}>
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="border-[#DDE8DF] bg-white p-5"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium text-[#788596]">{t('pages.totalStake')}</span><Target className="h-4 w-4 text-[#35B83A]"/></div><div className="text-xl font-bold text-[#172B45] tabular-nums">${formatNumber(totalStake,{minimumFractionDigits:2})} USD</div></Card>
          <Card className="border-[#DDE8DF] bg-white p-5"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium text-[#788596]">Open positions</span><Activity className="h-4 w-4 text-[#35B83A]"/></div><div className="text-xl font-bold text-[#172B45] tabular-nums">{positions.length}</div></Card>
          <Card className="border-[#DDE8DF] bg-white p-5"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium text-[#788596]">Closed trades</span><Clock className="h-4 w-4 text-[#788596]"/></div><div className="text-xl font-bold text-[#172B45] tabular-nums">{closed.length}</div></Card>
          <Card className="border-[#DDE8DF] bg-white p-5"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium text-[#788596]">Closed P/L</span><ShieldAlert className="h-4 w-4 text-[#788596]"/></div><div className={cn("text-xl font-bold tabular-nums",closedPnl>=0?"text-[#248F29]":"text-[#DC2626]")}>{closedPnl>=0?"+":"−"}${formatNumber(Math.abs(closedPnl),{minimumFractionDigits:2})}</div></Card>
        </div>

        {error && <p role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3.5 text-xs text-[#DC2626]">Trade records could not be synchronized: {error.message}</p>}

        <Card className="overflow-hidden border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><div><h2 className="text-sm font-semibold text-[#172B45]">Open positions</h2><p className="mt-0.5 text-xs text-[#788596]">Current exposure in your {accountMode} account</p></div><span className="rounded-full bg-[#E7F7E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#248F29]">{positions.length} active</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr><th className="px-4 py-3">Time opened</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">{t('tables.instrument')}</th><th className="px-4 py-3">{t('tables.type')}</th><th className="px-4 py-3 text-right">{t('trading.entryLive')}</th><th className="px-4 py-3 text-right">{t('tables.stake')}</th><th className="px-4 py-3 text-right">{t('trading.duration')}</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{loading?<tr><td colSpan={8} className="p-10 text-center text-[#788596]">{t('common.loading')}</td></tr>:positions.length===0?<tr><td colSpan={8} className="p-10 text-center text-[#788596]">No open positions in this account mode.</td></tr>:positions.map((pos:any)=>{const entry=pos.openedAt??pos.entryTime??pos.timestamp;return <tr key={pos.id} className="hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{dateLabel(entry)}</td><td className="px-4 py-3 font-mono text-[11px] text-[#788596]">{pos.id.slice(0,8).toUpperCase()}</td><td className="px-4 py-3 font-semibold text-[#172B45]">{pos.instrument}</td><td className="px-4 py-3"><span className={cn("rounded-md border px-2 py-0.5 text-[10px] font-semibold",pos.vector==="CALL"||pos.vector==="BUY"?"border-[#B9E5BC] bg-[#E7F7E8] text-[#248F29]":"border-[#F3D1D4] bg-[#FDF2F3] text-[#DC2626]")}>{pos.vector||pos.side}</span></td><td className="px-4 py-3 text-right font-mono">{formatNumber(Number(pos.entryPrice||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-right font-mono">${formatNumber(Number(pos.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-right text-[#263445]">{pos.duration||pos.timeframe||"Open-ended"}</td><td className="px-4 py-3 font-semibold text-[#248F29]">{pos.status}</td></tr>})}</tbody></table></div>
        </Card>

        <Card className="overflow-hidden border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><h2 className="text-sm font-semibold text-[#172B45]">Pending orders</h2><span className="text-xs font-medium text-[#788596]">{pending.length} pending</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr><th className="px-4 py-3">Created</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Instrument</th><th className="px-4 py-3">Side / type</th><th className="px-4 py-3 text-right">Stake</th><th className="px-4 py-3 text-right">Trigger price</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{loading?<tr><td colSpan={7} className="p-10 text-center text-[#788596]">{t('common.loading')}</td></tr>:pending.length===0?<tr><td colSpan={7} className="p-10 text-center text-[#788596]">No pending orders in this account mode.</td></tr>:pending.map((pos:any)=><tr key={pos.id} className="hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{dateLabel(pos.timestamp??pos.createdAt??pos.placedAt)}</td><td className="px-4 py-3 font-mono text-[11px] text-[#788596]">{pos.id.slice(0,8).toUpperCase()}</td><td className="px-4 py-3 font-semibold text-[#172B45]">{pos.instrument}</td><td className="px-4 py-3">{pos.vector||pos.side||"—"} · {pos.orderType||"PENDING"}</td><td className="px-4 py-3 text-right font-mono">${formatNumber(Number(pos.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-right font-mono">{formatNumber(Number(pos.limitPrice??pos.entryPrice??0),{minimumFractionDigits:2})}</td><td className="px-4 py-3"><span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-semibold text-[#B45309]">Pending</span></td></tr>)}</tbody></table></div>
        </Card>

        <Card className="overflow-hidden border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><div><h2 className="text-sm font-semibold text-[#172B45]">Previous closed positions</h2><p className="mt-0.5 text-xs text-[#788596]">Settled, expired and closed positions remain available here</p></div><span className="text-xs font-medium text-[#788596]">{closed.length} records</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr><th className="px-4 py-3">Opened</th><th className="px-4 py-3">Closed / settled</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Instrument</th><th className="px-4 py-3">Side</th><th className="px-4 py-3 text-right">Stake</th><th className="px-4 py-3 text-right">Profit / loss</th><th className="px-4 py-3">Close reason</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{loading?<tr><td colSpan={8} className="p-10 text-center text-[#788596]">{t('common.loading')}</td></tr>:closed.length===0?<tr><td colSpan={8} className="p-10 text-center text-[#788596]">No previous closed positions recorded.</td></tr>:closed.map((pos:any)=>{const pnl=Number(pos.profit??pos.pnl??0);return <tr key={pos.id} className="hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{dateLabel(pos.openedAt??pos.entryTime??pos.timestamp)}</td><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{dateLabel(pos.closedAt??pos.exitTime??pos.settledAt)}</td><td className="px-4 py-3 font-mono text-[11px] text-[#788596]">{pos.id.slice(0,8).toUpperCase()}</td><td className="px-4 py-3 font-semibold text-[#172B45]">{pos.instrument}</td><td className="px-4 py-3">{pos.vector||pos.side||"—"}</td><td className="px-4 py-3 text-right font-mono">${formatNumber(Number(pos.stake||0),{minimumFractionDigits:2})}</td><td className={cn("px-4 py-3 text-right font-mono font-semibold",pnl>=0?"text-[#248F29]":"text-[#DC2626]")}>{pnl>=0?"+":"−"}${formatNumber(Math.abs(pnl),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-[#788596]">{pos.closeReason||pos.status}</td></tr>})}</tbody></table></div>
        </Card>

        <div className="text-right text-xs text-[#788596]"><Link href="/client/history" className="inline-flex items-center font-semibold text-[#248F29] hover:underline">Open complete My Trades view <ArrowUpRight className="ml-1 h-3.5 w-3.5"/></Link></div>
      </div>
    </AuthedLayout>
  );
}
