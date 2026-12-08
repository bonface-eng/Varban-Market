"use client";

import { useState } from "react";
import { useAccountMode } from "@/app/lib/use-account-mode";
import { usePositions } from "@/app/lib/use-positions";
import { cancelOrder } from "@/app/lib/trades";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Clock, AlertCircle, FileText } from "lucide-react";
import { useUser, useFirestore } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";
import Link from "next/link";
import { cn } from "@/app/lib/utils";

function timeLabel(value: unknown) {
  const timestamp = typeof value === "number" ? value : value instanceof Date ? value.getTime() : 0;
  return timestamp > 0 ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp)) : "—";
}

export default function OrderManagementPage() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, formatNumber, locale } = useTranslation();
  const { mode: accountMode } = useAccountMode();
  const { all, open: openPositions, pending: orders, closed, loading, error } = usePositions(accountMode);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const handleCancel = async (order: any) => {
    if (!user || !db || busyId) return;
    setBusyId(order.id); setActionError("");
    try {
      const result = await cancelOrder(db, user.uid, order);
      if (result.ok === false) setActionError(result.error);
    } catch {
      setActionError("The pending order could not be cancelled. Refresh and try again.");
    } finally { setBusyId(null); }
  };

  return (
    <AuthedLayout title={t('pages.ordersTitle')} subtitle={c(locale, "liveContracts", { mode: accountMode === "DEMO" ? c(locale, "practiceExposure") : c(locale, "realExposure") })}>
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[{label:"All records",value:all.length},{label:"Open positions",value:openPositions.length},{label:"Pending orders",value:orders.length},{label:"Previously closed",value:closed.length}].map(item=><Card key={item.label} className="border-[#E4E4E4] bg-white p-4 shadow-sm"><p className="text-[9px] font-bold uppercase tracking-widest text-[#667085]">{item.label}</p><p className="mt-2 font-mono text-2xl font-semibold text-[#101828]">{item.value}</p></Card>)}
        </div>
        {actionError && <p role="alert" className="border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">{actionError}</p>}
        {error && <p role="alert" className="border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">Trade records could not be synchronized. {error.message}</p>}

        <Card className="overflow-hidden border-[#E4E4E4] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] p-4"><div className="flex items-center gap-2"><Clock className="h-4 w-4 text-[#C9A227]"/><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Pending orders</h2></div><span className="font-mono text-xs text-[#667085]">{orders.length}</span></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-[#F7F7F5] text-[9px] font-bold uppercase tracking-widest text-[#6B7280]"><tr><th className="p-4">Time created</th><th className="p-4">{t('tables.reference')}</th><th className="p-4">{t('tables.instrument')}</th><th className="p-4">Side / type</th><th className="p-4 text-right">{t('tables.stake')}</th><th className="p-4 text-right">Trigger price</th><th className="p-4 text-center">{t('common.status')}</th><th className="p-4 text-center">Action</th></tr></thead>
              <tbody className="divide-y divide-[#E4E4E4] font-mono">
                {loading ? <tr><td colSpan={8} className="p-12 text-center text-[#667085]">{t('common.loading')}</td></tr> : orders.length === 0 ? <tr><td colSpan={8} className="p-12 text-center text-[#667085]">No pending orders in this account mode.</td></tr> : orders.map(order=><tr key={order.id} className="text-[10px] hover:bg-[#F7F7F5]"><td className="whitespace-nowrap p-4 text-[#667085]">{timeLabel(order.timestamp ?? order.createdAt ?? order.placedAt)}</td><td className="p-4 text-[#667085]">{order.id.slice(0,8).toUpperCase()}</td><td className="p-4 font-bold text-[#101828]">{order.instrument}</td><td className="p-4">{order.vector} · {order.orderType || "PENDING"}</td><td className="p-4 text-right">${formatNumber(Number(order.stake||0),{minimumFractionDigits:2})}</td><td className="p-4 text-right">{formatNumber(Number(order.limitPrice??order.entryPrice??0),{minimumFractionDigits:2})}</td><td className="p-4 text-center"><span className="border border-[#C9A227] px-2 py-1 text-[9px] font-bold uppercase text-[#A27D10]">Pending</span></td><td className="p-4 text-center">{accountMode === "DEMO" ? <button type="button" disabled={busyId!==null} onClick={()=>void handleCancel(order)} className="border border-[#D0D5DD] px-3 py-1.5 text-[9px] font-bold uppercase text-[#C43D3D] hover:bg-[#FEF2F2] disabled:opacity-50">{busyId===order.id?"Cancelling…":c(locale,"cancelAction")}</button> : <span className="text-[9px] font-semibold text-[#667085]">Managed by execution service</span>}</td></tr>)}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden border-[#E4E4E4] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] p-4"><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Open positions</h2><span className="font-mono text-xs text-[#667085]">{openPositions.length} active</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#F7F7F5] text-[9px] font-bold uppercase tracking-widest text-[#6B7280]"><tr><th className="p-4">Opened</th><th className="p-4">Reference</th><th className="p-4">Instrument</th><th className="p-4">Side</th><th className="p-4 text-right">Stake</th><th className="p-4 text-right">Entry price</th><th className="p-4">Status</th></tr></thead><tbody className="divide-y divide-[#E4E4E4] font-mono">{loading?<tr><td colSpan={7} className="p-10 text-center text-[#667085]">{t('common.loading')}</td></tr>:openPositions.length===0?<tr><td colSpan={7} className="p-10 text-center text-[#667085]">No open positions in this account mode.</td></tr>:openPositions.map(item=><tr key={item.id} className="text-[10px] hover:bg-[#F7F7F5]"><td className="whitespace-nowrap p-4 text-[#667085]">{timeLabel(item.openedAt??item.entryTime??item.timestamp)}</td><td className="p-4 text-[#667085]">{item.id.slice(0,8).toUpperCase()}</td><td className="p-4 font-bold text-[#101828]">{item.instrument}</td><td className="p-4">{item.vector||item.side||"—"}</td><td className="p-4 text-right">${formatNumber(Number(item.stake||0),{minimumFractionDigits:2})}</td><td className="p-4 text-right">{formatNumber(Number(item.entryPrice||0),{minimumFractionDigits:2})}</td><td className="p-4 uppercase text-[#16835B]">Open</td></tr>)}</tbody></table></div>
        </Card>

        <Card className="overflow-hidden border-[#E4E4E4] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] p-4"><div className="flex items-center gap-2"><FileText className="h-4 w-4 text-[#667085]"/><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Previous closed orders and trades</h2></div><span className="font-mono text-xs text-[#667085]">{closed.length} records</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-[#F7F7F5] text-[9px] font-bold uppercase tracking-widest text-[#6B7280]"><tr><th className="p-4">Opened</th><th className="p-4">Closed</th><th className="p-4">Reference</th><th className="p-4">Instrument</th><th className="p-4">Side / order type</th><th className="p-4 text-right">Stake</th><th className="p-4 text-right">Profit / loss</th><th className="p-4">Result</th></tr></thead><tbody className="divide-y divide-[#E4E4E4] font-mono">{loading?<tr><td colSpan={8} className="p-10 text-center text-[#667085]">{t('common.loading')}</td></tr>:closed.length===0?<tr><td colSpan={8} className="p-10 text-center text-[#667085]">No closed orders or trades recorded yet.</td></tr>:closed.map(item=>{const pnl=Number(item.profit??item.pnl??0);return <tr key={item.id} className="text-[10px] hover:bg-[#F7F7F5]"><td className="whitespace-nowrap p-4 text-[#667085]">{timeLabel(item.openedAt??item.entryTime??item.timestamp)}</td><td className="whitespace-nowrap p-4 text-[#667085]">{timeLabel(item.closedAt??item.exitTime??item.settledAt)}</td><td className="p-4 text-[#667085]">{item.id.slice(0,8).toUpperCase()}</td><td className="p-4 font-bold text-[#101828]">{item.instrument}</td><td className="p-4">{item.vector||item.side||"—"} · {item.orderType||item.kind||"TRADE"}</td><td className="p-4 text-right">${formatNumber(Number(item.stake||0),{minimumFractionDigits:2})}</td><td className={cn("p-4 text-right font-bold",pnl>=0?"text-[#16835B]":"text-[#C43D3D]")}>{pnl>=0?"+":"−"}${formatNumber(Math.abs(pnl),{minimumFractionDigits:2})}</td><td className="p-4 uppercase text-[#667085]">{item.closeReason||item.status}</td></tr>})}</tbody></table></div>
        </Card>

        <div className="flex items-center gap-3 border border-[#E4E4E4] bg-[#F7F7F5] p-4 text-[#6B7280]"><AlertCircle className="h-4 w-4 shrink-0"/><p className="text-[10px] font-bold uppercase tracking-widest leading-relaxed">Pending orders remain separate from executed positions. Closed activity is read from the same account-scoped trade ledger.</p></div>
        <p className="text-right text-xs text-[#667085]"><Link href="/client/history" className="font-semibold text-[#0055FF] underline underline-offset-4">Open complete My Trades history</Link></p>
      </div>
    </AuthedLayout>
  );
}
