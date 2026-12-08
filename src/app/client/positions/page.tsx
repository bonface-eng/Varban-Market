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
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Card className="border-[#E4E4E4] bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280]">{t('pages.totalStake')}</span><Target className="h-4 w-4 text-[#0055FF]"/></div><div className="font-mono text-xl font-bold">${formatNumber(totalStake,{minimumFractionDigits:2})} USD</div></Card>
          <Card className="border-[#E4E4E4] bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280]">Open positions</span><Activity className="h-4 w-4 text-[#16835B]"/></div><div className="font-mono text-xl font-bold">{positions.length}</div></Card>
          <Card className="border-[#E4E4E4] bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280]">Closed trades</span><Clock className="h-4 w-4 text-[#667085]"/></div><div className="font-mono text-xl font-bold">{closed.length}</div></Card>
          <Card className="border-[#E4E4E4] bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280]">Closed P/L</span><ShieldAlert className="h-4 w-4 text-[#667085]"/></div><div className={cn("font-mono text-xl font-bold",closedPnl>=0?"text-[#16835B]":"text-[#C43D3D]")}>{closedPnl>=0?"+":"−"}${formatNumber(Math.abs(closedPnl),{minimumFractionDigits:2})}</div></Card>
        </div>

        {error && <p role="alert" className="border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">Trade records could not be synchronized: {error.message}</p>}

        <Card className="overflow-hidden border-[#E4E4E4] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] p-4"><div><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Open positions</h2><p className="mt-1 text-[10px] text-[#667085]">Current exposure in your {accountMode} account</p></div><span className="font-mono text-xs text-[#667085]">{positions.length} active</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-xs"><thead className="bg-[#F7F7F5] text-[9px] font-bold uppercase tracking-widest text-[#6B7280]"><tr><th className="p-4">Time opened</th><th className="p-4">Reference</th><th className="p-4">{t('tables.instrument')}</th><th className="p-4">{t('tables.type')}</th><th className="p-4 text-right">{t('trading.entryLive')}</th><th className="p-4 text-right">{t('tables.stake')}</th><th className="p-4 text-right">{t('trading.duration')}</th><th className="p-4">Status</th></tr></thead><tbody className="divide-y divide-[#E4E4E4] font-mono">{loading?<tr><td colSpan={8} className="p-10 text-center text-[#667085]">{t('common.loading')}</td></tr>:positions.length===0?<tr><td colSpan={8} className="p-10 text-center text-[#667085]">No open positions in this account mode.</td></tr>:positions.map((pos:any)=>{const entry=pos.openedAt??pos.entryTime??pos.timestamp;return <tr key={pos.id} className="text-[10px] hover:bg-[#F7F7F5]"><td className="whitespace-nowrap p-4 text-[#667085]">{dateLabel(entry)}</td><td className="p-4 text-[#667085]">{pos.id.slice(0,8).toUpperCase()}</td><td className="p-4 font-bold text-[#101828]">{pos.instrument}</td><td className="p-4"><span className={cn("border px-1.5 py-0.5 text-[9px] font-bold",pos.vector==="CALL"||pos.vector==="BUY"?"border-[#16835B] text-[#16835B]":"border-[#C43D3D] text-[#C43D3D]")}>{pos.vector||pos.side}</span></td><td className="p-4 text-right">{formatNumber(Number(pos.entryPrice||0),{minimumFractionDigits:2})}</td><td className="p-4 text-right">${formatNumber(Number(pos.stake||0),{minimumFractionDigits:2})}</td><td className="p-4 text-right text-[#0055FF]">{pos.duration||pos.timeframe||"Open-ended"}</td><td className="p-4 uppercase text-[#16835B]">{pos.status}</td></tr>})}</tbody></table></div>
        </Card>

        <Card className="overflow-hidden border-[#E4E4E4] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] p-4"><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Pending orders</h2><span className="font-mono text-xs text-[#667085]">{pending.length} pending</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#F7F7F5] text-[9px] font-bold uppercase tracking-widest text-[#6B7280]"><tr><th className="p-4">Created</th><th className="p-4">Reference</th><th className="p-4">Instrument</th><th className="p-4">Side / type</th><th className="p-4 text-right">Stake</th><th className="p-4 text-right">Trigger price</th><th className="p-4">Status</th></tr></thead><tbody className="divide-y divide-[#E4E4E4] font-mono">{loading?<tr><td colSpan={7} className="p-10 text-center text-[#667085]">{t('common.loading')}</td></tr>:pending.length===0?<tr><td colSpan={7} className="p-10 text-center text-[#667085]">No pending orders in this account mode.</td></tr>:pending.map((pos:any)=><tr key={pos.id} className="text-[10px] hover:bg-[#F7F7F5]"><td className="whitespace-nowrap p-4 text-[#667085]">{dateLabel(pos.timestamp??pos.createdAt??pos.placedAt)}</td><td className="p-4 text-[#667085]">{pos.id.slice(0,8).toUpperCase()}</td><td className="p-4 font-bold text-[#101828]">{pos.instrument}</td><td className="p-4">{pos.vector||pos.side||"—"} · {pos.orderType||"PENDING"}</td><td className="p-4 text-right">${formatNumber(Number(pos.stake||0),{minimumFractionDigits:2})}</td><td className="p-4 text-right">{formatNumber(Number(pos.limitPrice??pos.entryPrice??0),{minimumFractionDigits:2})}</td><td className="p-4 uppercase text-[#A27D10]">Pending</td></tr>)}</tbody></table></div>
        </Card>

        <Card className="overflow-hidden border-[#E4E4E4] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] p-4"><div><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Previous closed positions</h2><p className="mt-1 text-[10px] text-[#667085]">Settled, expired and closed positions remain available here</p></div><span className="font-mono text-xs text-[#667085]">{closed.length} records</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-xs"><thead className="bg-[#F7F7F5] text-[9px] font-bold uppercase tracking-widest text-[#6B7280]"><tr><th className="p-4">Opened</th><th className="p-4">Closed / settled</th><th className="p-4">Reference</th><th className="p-4">Instrument</th><th className="p-4">Side</th><th className="p-4 text-right">Stake</th><th className="p-4 text-right">Profit / loss</th><th className="p-4">Close reason</th></tr></thead><tbody className="divide-y divide-[#E4E4E4] font-mono">{loading?<tr><td colSpan={8} className="p-10 text-center text-[#667085]">{t('common.loading')}</td></tr>:closed.length===0?<tr><td colSpan={8} className="p-10 text-center text-[#667085]">No previous closed positions recorded.</td></tr>:closed.map((pos:any)=>{const pnl=Number(pos.profit??pos.pnl??0);return <tr key={pos.id} className="text-[10px] hover:bg-[#F7F7F5]"><td className="whitespace-nowrap p-4 text-[#667085]">{dateLabel(pos.openedAt??pos.entryTime??pos.timestamp)}</td><td className="whitespace-nowrap p-4 text-[#667085]">{dateLabel(pos.closedAt??pos.exitTime??pos.settledAt)}</td><td className="p-4 text-[#667085]">{pos.id.slice(0,8).toUpperCase()}</td><td className="p-4 font-bold text-[#101828]">{pos.instrument}</td><td className="p-4">{pos.vector||pos.side||"—"}</td><td className="p-4 text-right">${formatNumber(Number(pos.stake||0),{minimumFractionDigits:2})}</td><td className={cn("p-4 text-right font-bold",pnl>=0?"text-[#16835B]":"text-[#C43D3D]")}>{pnl>=0?"+":"−"}${formatNumber(Math.abs(pnl),{minimumFractionDigits:2})}</td><td className="p-4 text-[#667085]">{pos.closeReason||pos.status}</td></tr>})}</tbody></table></div>
        </Card>

        <div className="text-right text-xs text-[#667085]"><Link href="/client/history" className="inline-flex items-center font-semibold text-[#0055FF] underline underline-offset-4">Open complete My Trades view <ArrowUpRight className="ml-1 h-3 w-3"/></Link></div>
      </div>
    </AuthedLayout>
  );
}
