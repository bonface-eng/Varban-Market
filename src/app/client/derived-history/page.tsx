"use client";

import Link from "next/link";
import { ArrowLeft, History, RefreshCw, Activity } from "lucide-react";
import { useAccountMode } from "@/app/lib/use-account-mode";
import { usePositions } from "@/app/lib/use-positions";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useTranslation } from "@/app/lib/i18n-context";
import { useEffect, useState } from "react";
import { useSyntheticFeed } from "@/app/lib/synthetic/use-synthetic-feed";
import { didWin, durationMs, type ContractType, type ContractSide, type DurationUnit } from "@/app/lib/synthetic/derived-contracts";

function dateTime(value?: number) {
  if (!value || !Number.isFinite(value)) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium", hour12: false }).format(new Date(value));
}
function clockDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600), m = Math.floor((safe % 3600) / 60), s = safe % 60;
  return h ? `${h}h ${m}m ${s}s` : m ? `${m}m ${s}s` : `${s}s`;
}
function contractDuration(item: any) {
  const unit = (item.unit || "ticks") as DurationUnit;
  const duration = Math.max(1, Number(item.duration || 1));
  return unit === "ticks" ? `${duration} ticks` : `${duration} ${unit === "s" ? "seconds" : unit === "m" ? "minutes" : unit === "h" ? "hours" : "days"}`;
}

function RunningDerivedContract({ item, formatNumber }: { item: any; formatNumber: (value: number, options?: any) => string }) {
  const { lastTick, feedStatus, isFresh } = useSyntheticFeed(String(item.instrument || item.symbol), 500);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const unit = (item.unit || "ticks") as DurationUnit;
  const duration = Math.max(1, Number(item.duration || 1));
  const enteredAt = Number(item.entryTime ?? item.entryAt ?? item.openedAt ?? item.timestamp);
  const elapsedMs = Number.isFinite(enteredAt) ? Math.max(0, now - enteredAt) : 0;
  const currentPrice = isFresh && lastTick ? lastTick.price : null;
  const isTickBased = unit === "ticks";
  const finalTick = Number(item.finalTick ?? (Number(item.entryTick || 0) + Math.max(1, Math.round(durationMs(duration, unit, 500) / 500))));
  const ticksElapsed = lastTick && item.entryTick !== undefined ? Math.max(0, lastTick.tick - Number(item.entryTick)) : null;
  const ticksRemaining = lastTick ? Math.max(0, finalTick - lastTick.tick) : null;
  const timeRemaining = Math.max(0, durationMs(duration, unit, 500) - elapsedMs);

  let winningNow = false;
  if (currentPrice !== null) {
    try {
      winningNow = didWin({
        type: item.type as ContractType,
        side: item.side as ContractSide,
        digit: Number(item.digit || 0),
        entryPrice: Number(item.entryPrice),
        resetPrice: item.resetPrice ?? currentPrice,
        exitPrice: currentPrice,
      });
    } catch { winningNow = false; }
  }
  const floating = currentPrice === null ? null : Number((winningNow ? Number(item.payout || 0) - Number(item.stake || 0) : -Number(item.stake || 0)).toFixed(2));
  const progress = isTickBased
    ? ticksRemaining === null ? "Waiting for feed" : `${ticksElapsed ?? 0} elapsed · ${ticksRemaining} ticks left`
    : `${clockDuration(elapsedMs / 1000)} elapsed · ${clockDuration(timeRemaining / 1000)} left`;
  const remainingLabel = isTickBased ? (ticksRemaining === null ? "Waiting for feed" : ticksRemaining === 0 ? "Settlement pending" : `${ticksRemaining} ticks`) : timeRemaining <= 0 ? "Settlement pending" : clockDuration(timeRemaining / 1000);

  return <tr className="border-t border-[#E7EFE8] text-[#191719]">
    <td className="px-4 py-3"><div className="font-semibold text-[#191719]">{item.instrument || item.symbol}</div><div className="mt-1 text-[10px] text-[#777477]">{String(item.type || "Contract").replaceAll("_", " ")} · {item.side || item.vector}</div></td>
    <td className="whitespace-nowrap px-4 py-3 text-[10px] tabular-nums">{dateTime(enteredAt)}</td>
    <td className="px-4 py-3"><div className="font-mono tabular-nums">{contractDuration(item)}</div><div className="mt-1 text-[10px] text-[#777477]">{isTickBased ? "Tick-based" : "Time-based"}</div></td>
    <td className="px-4 py-3 font-mono tabular-nums">{formatNumber(Number(item.entryPrice || 0), { minimumFractionDigits: 2 })}</td>
    <td className="px-4 py-3 font-mono tabular-nums">{currentPrice === null ? "Feed unavailable" : formatNumber(currentPrice, { minimumFractionDigits: 2 })}</td>
    <td className="px-4 py-3 font-mono tabular-nums">${formatNumber(Number(item.marginUsed ?? item.margin ?? item.stake ?? 0), { minimumFractionDigits: 2 })}</td>
    <td className={`px-4 py-3 font-mono font-bold tabular-nums ${floating === null ? "text-[#777477]" : floating >= 0 ? "text-[#F36B0B]" : "text-[#C43D3D]"}`}>{floating === null ? "—" : `${floating >= 0 ? "+" : "−"}$${formatNumber(Math.abs(floating), { minimumFractionDigits: 2 })}`}</td>
    <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] tabular-nums"><div>{progress}</div><div className="mt-1 text-[#777477]">Remaining: {remainingLabel}</div></td>
    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 text-[9px] font-bold uppercase ${feedStatus === "connected" ? "text-[#F36B0B]" : "text-[#B54708]"}`}><span className={`h-1.5 w-1.5 rounded-full ${feedStatus === "connected" ? "animate-pulse bg-[#F36B0B]" : "bg-[#B54708]"}`}/>{feedStatus === "connected" ? (winningNow ? "Potential win" : "In progress") : "Feed stale"}</span></td>
  </tr>;
}

export default function DerivedHistoryPage() {
  const { mode } = useAccountMode();
  const { all, loading } = usePositions(mode);
  const { formatNumber } = useTranslation();
  const contracts = all.filter(position => position.kind === "DERIVED");
  const running = contracts.filter(position => position.status === "Open");
  const history = contracts.filter(position => position.status === "Closed");

  return <AuthedLayout title="Derived history" subtitle="Live contract monitoring and settled synthetic-index records">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/client/derived-terminal" className="inline-flex items-center gap-2 text-sm font-medium text-[#777477] hover:text-[#191719]"><ArrowLeft className="h-4 w-4" /> Back to Derived Hub</Link>
        <span className="border border-[#E7E3E0] bg-white px-3 py-2 text-xs font-semibold text-[#777477]">{mode} account</span>
      </div>
      <div className="border-b border-[#E7E3E0] pb-4">
        <div className="flex items-center gap-3"><History className="h-5 w-5 text-[#191719]"/><div><h2 className="text-sm font-semibold text-[#191719]">Your contract activity</h2><p className="mt-1 text-xs text-[#777477]">Execution timestamps are recorded per contract. Tick-based contracts progress by received ticks; time-based contracts progress by elapsed clock time.</p></div></div>
      </div>
      <section className="overflow-hidden border-y border-[#E7E3E0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E7E3E0] px-4 py-3"><div className="flex items-center gap-2"><Activity className="h-4 w-4 text-[#F36B0B]"/><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#191719]">Running contracts</h2></div><span className="font-mono text-[10px] text-[#777477]">{running.length} active</span></div>
        {loading ? <div className="p-10 text-center text-sm text-[#777477]"><RefreshCw className="mx-auto mb-3 h-5 w-5 animate-spin"/>Loading your contracts…</div> : running.length === 0 ? <div className="p-8 text-center text-sm text-[#777477]">No open Derived contracts in this account mode.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1250px] text-left text-xs"><thead className="bg-[#F7FBF7] text-[9px] uppercase tracking-wider text-[#777477]"><tr>{["Market / contract","Executed at","Contract duration","Entry price","Live price","Stake / margin","Indicative P/L","Progress","Live status"].map(label=><th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{running.map(item=><RunningDerivedContract key={item.id} item={item} formatNumber={formatNumber}/>)}</tbody></table></div>}
      </section>
      <section className="overflow-hidden border-y border-[#E7E3E0] bg-white">
        <div className="border-b border-[#E7E3E0] px-4 py-3"><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#191719]">Settled contract history</h2></div>
        {loading ? <div className="p-8 text-center text-sm text-[#777477]">Loading history…</div> : history.length === 0 ? <div className="p-10 text-center"><History className="mx-auto h-8 w-8 text-[#9CA3AF]"/><h3 className="mt-3 text-sm font-semibold text-[#191719]">No settled Derived contracts yet</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#777477]">Settled results will appear here after a contract is completed.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="bg-[#F7FBF7] text-[10px] uppercase tracking-wide text-[#777477]"><tr>{["Reference","Instrument","Contract","Duration type","Stake","Entry / exit","Result","Profit / loss","Executed at","Settled at"].map(label=><th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#E7E3E0]">{history.map((item:any)=>{const unit=(item.unit||"ticks") as DurationUnit;return <tr key={item.id} className="text-[#191719]"><td className="px-4 py-3 font-mono text-xs">{String(item.id).slice(0,10).toUpperCase()}</td><td className="px-4 py-3 font-semibold">{item.instrument || item.symbol || "—"}</td><td className="px-4 py-3">{[item.type,item.side,item.digit !== undefined ? `digit ${item.digit}` : null].filter(Boolean).join(" · ") || "Derived contract"}</td><td className="px-4 py-3 text-xs">{contractDuration(item)}<div className="text-[10px] text-[#777477]">{unit==="ticks"?"Tick-based":"Time-based"}</div></td><td className="px-4 py-3 font-mono">{formatNumber(Number(item.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 font-mono text-xs">{formatNumber(Number(item.entryPrice||0),{minimumFractionDigits:2})} / {formatNumber(Number(item.exitPrice||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3">{item.result || item.status || "Closed"}</td><td className={`px-4 py-3 font-mono font-semibold ${Number(item.profit||0)>=0?"text-[#F36B0B]":"text-[#C43D3D]"}`}>{Number(item.profit||0)>=0?"+":"−"}{formatNumber(Math.abs(Number(item.profit||0)),{minimumFractionDigits:2})}</td><td className="px-4 py-3 whitespace-nowrap text-xs text-[#777477]">{dateTime(Number(item.entryTime??item.entryAt??item.openedAt??item.timestamp))}</td><td className="px-4 py-3 whitespace-nowrap text-xs text-[#777477]">{dateTime(Number(item.exitTime??item.closedAt??item.exitAt??item.exitTimestamp))}</td></tr>})}</tbody></table></div>}
      </section>
    </div>
  </AuthedLayout>;
}
