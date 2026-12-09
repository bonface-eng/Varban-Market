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
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[{label:"All records",value:all.length},{label:"Open positions",value:openPositions.length},{label:"Pending orders",value:orders.length},{label:"Previously closed",value:closed.length}].map(item=><Card key={item.label} className="border-[#DDE8DF] bg-white p-5"><p className="text-xs font-medium text-[#788596]">{item.label}</p><p className="mt-2 text-2xl font-bold text-[#172B45] tabular-nums">{item.value}</p></Card>)}
        </div>
        {actionError && <p role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3.5 text-xs text-[#DC2626]">{actionError}</p>}
        {error && <p role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3.5 text-xs text-[#DC2626]">Trade records could not be synchronized. {error.message}</p>}

        <Card className="overflow-hidden border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><div className="flex items-center gap-2"><Clock className="h-4 w-4 text-[#F59E0B]"/><h2 className="text-sm font-semibold text-[#172B45]">Pending orders</h2></div><span className="text-xs font-medium text-[#788596]">{orders.length}</span></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr><th className="px-4 py-3">Time created</th><th className="px-4 py-3">{t('tables.reference')}</th><th className="px-4 py-3">{t('tables.instrument')}</th><th className="px-4 py-3">Side / type</th><th className="px-4 py-3 text-right">{t('tables.stake')}</th><th className="px-4 py-3 text-right">Trigger price</th><th className="px-4 py-3 text-center">{t('common.status')}</th><th className="px-4 py-3 text-center">Action</th></tr></thead>
              <tbody className="divide-y divide-[#E7EFE8]">
                {loading ? <tr><td colSpan={8} className="p-12 text-center text-[#788596]">{t('common.loading')}</td></tr> : orders.length === 0 ? <tr><td colSpan={8} className="p-12 text-center text-[#788596]">No pending orders in this account mode.</td></tr> : orders.map(order=><tr key={order.id} className="hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{timeLabel(order.timestamp ?? order.createdAt ?? order.placedAt)}</td><td className="px-4 py-3 font-mono text-[11px] text-[#788596]">{order.id.slice(0,8).toUpperCase()}</td><td className="px-4 py-3 font-semibold text-[#172B45]">{order.instrument}</td><td className="px-4 py-3">{order.vector} · {order.orderType || "PENDING"}</td><td className="px-4 py-3 text-right font-mono">${formatNumber(Number(order.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-right font-mono">{formatNumber(Number(order.limitPrice??order.entryPrice??0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-center"><span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-semibold text-[#B45309]">Pending</span></td><td className="px-4 py-3 text-center">{accountMode === "DEMO" ? <button type="button" disabled={busyId!==null} onClick={()=>void handleCancel(order)} className="rounded-lg border border-[#F3D1D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FDF2F3] disabled:opacity-50">{busyId===order.id?"Cancelling…":c(locale,"cancelAction")}</button> : <span className="text-[11px] font-medium text-[#788596]">Managed by execution service</span>}</td></tr>)}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><h2 className="text-sm font-semibold text-[#172B45]">Open positions</h2><span className="rounded-full bg-[#E7F7E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#248F29]">{openPositions.length} active</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr><th className="px-4 py-3">Opened</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Instrument</th><th className="px-4 py-3">Side</th><th className="px-4 py-3 text-right">Stake</th><th className="px-4 py-3 text-right">Entry price</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{loading?<tr><td colSpan={7} className="p-10 text-center text-[#788596]">{t('common.loading')}</td></tr>:openPositions.length===0?<tr><td colSpan={7} className="p-10 text-center text-[#788596]">No open positions in this account mode.</td></tr>:openPositions.map(item=><tr key={item.id} className="hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{timeLabel(item.openedAt??item.entryTime??item.timestamp)}</td><td className="px-4 py-3 font-mono text-[11px] text-[#788596]">{item.id.slice(0,8).toUpperCase()}</td><td className="px-4 py-3 font-semibold text-[#172B45]">{item.instrument}</td><td className="px-4 py-3">{item.vector||item.side||"—"}</td><td className="px-4 py-3 text-right font-mono">${formatNumber(Number(item.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-right font-mono">{formatNumber(Number(item.entryPrice||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 font-semibold text-[#248F29]">Open</td></tr>)}</tbody></table></div>
        </Card>

        <Card className="overflow-hidden border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><div className="flex items-center gap-2"><FileText className="h-4 w-4 text-[#788596]"/><h2 className="text-sm font-semibold text-[#172B45]">Previous closed orders and trades</h2></div><span className="text-xs font-medium text-[#788596]">{closed.length} records</span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr><th className="px-4 py-3">Opened</th><th className="px-4 py-3">Closed</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Instrument</th><th className="px-4 py-3">Side / order type</th><th className="px-4 py-3 text-right">Stake</th><th className="px-4 py-3 text-right">Profit / loss</th><th className="px-4 py-3">Result</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{loading?<tr><td colSpan={8} className="p-10 text-center text-[#788596]">{t('common.loading')}</td></tr>:closed.length===0?<tr><td colSpan={8} className="p-10 text-center text-[#788596]">No closed orders or trades recorded yet.</td></tr>:closed.map(item=>{const pnl=Number(item.profit??item.pnl??0);return <tr key={item.id} className="hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{timeLabel(item.openedAt??item.entryTime??item.timestamp)}</td><td className="whitespace-nowrap px-4 py-3 text-[#788596]">{timeLabel(item.closedAt??item.exitTime??item.settledAt)}</td><td className="px-4 py-3 font-mono text-[11px] text-[#788596]">{item.id.slice(0,8).toUpperCase()}</td><td className="px-4 py-3 font-semibold text-[#172B45]">{item.instrument}</td><td className="px-4 py-3">{item.vector||item.side||"—"} · {item.orderType||item.kind||"TRADE"}</td><td className="px-4 py-3 text-right font-mono">${formatNumber(Number(item.stake||0),{minimumFractionDigits:2})}</td><td className={cn("px-4 py-3 text-right font-mono font-semibold",pnl>=0?"text-[#248F29]":"text-[#DC2626]")}>{pnl>=0?"+":"−"}${formatNumber(Math.abs(pnl),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-[#788596]">{item.closeReason||item.status}</td></tr>})}</tbody></table></div>
        </Card>

        <div className="flex items-center gap-3 rounded-xl border border-[#DDE8DF] bg-white p-4 text-[#788596]"><AlertCircle className="h-4 w-4 shrink-0 text-[#35B83A]"/><p className="text-xs leading-relaxed">Pending orders remain separate from executed positions. Closed activity is read from the same account-scoped trade ledger.</p></div>
        <p className="text-right text-xs text-[#788596]"><Link href="/client/history" className="font-semibold text-[#248F29] hover:underline">Open complete My Trades history</Link></p>
      </div>
    </AuthedLayout>
  );
}
