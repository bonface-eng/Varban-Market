"use client";

import { useAccountMode } from "@/app/lib/use-account-mode";
import { usePositions } from "@/app/lib/use-positions";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Download, AlertCircle, Activity } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";
import { DataTable } from "@/components/ui/data-table";
import { createColumnHelper } from "@tanstack/react-table";
import { type DataTableFeatures } from "@/components/ui/data-table-features";
import { cn } from "@/app/lib/utils";
import { useEffect, useMemo, useState, useCallback } from "react";
import { fetchLivePrice, isFreshQuote, type PriceSnapshot } from "@/app/lib/market-service";
import { closeTrade, type Position } from "@/app/lib/trades";
import { useSyntheticFeed } from "@/app/lib/synthetic/use-synthetic-feed";
import { didWin, type ContractType, type ContractSide, type DurationUnit } from "@/app/lib/synthetic/derived-contracts";

type Trade = Position & { profit: number; closedAt?: number };

type View = "ALL" | "OPEN" | "CLOSED" | "PENDING";

function formatDateTime(value?: number) {
  if (!value || !Number.isFinite(value)) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium", hour12: false }).format(new Date(value));
}

function elapsedLabel(start: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return days ? `${days}d ${hours}h ${minutes}m` : hours ? `${hours}h ${minutes}m ${remainder}s` : `${minutes}m ${remainder}s`;
}

function tradeTimeframe(position: any) {
  if (position.kind === "DERIVED") {
    const duration = Math.max(1, Number(position.duration || 1));
    const unit = String(position.unit || "ticks");
    return unit === "ticks" ? `${duration} ticks` : `${duration} ${({ s: "seconds", m: "minutes", h: "hours", d: "days" } as Record<string, string>)[unit] || unit}`;
  }
  if (position.kind === "DURATION" || position.duration) return String(position.duration || "Timed");
  return position.timeframe || position.interval || "Open-ended";
}

function DerivedLiveRow({ position, now, formatNumber, onClose, closing }: {
  position: Position; now: number; formatNumber: (value: number, options?: any) => string;
  onClose: (position: Position) => void; closing: boolean;
}) {
  const symbol = String(position.instrument || position.symbol || "");
  const feed = useSyntheticFeed(symbol, 500, position.isDemo ? "SYNTHETIC" : "DERIV");
  const unit = (position.unit || "ticks") as DurationUnit;
  const duration = Math.max(1, Number(position.duration || 1));
  const enteredAt = Number(position.entryTime ?? position.entryAt ?? position.openedAt ?? position.timestamp);
  const elapsedMs = Number.isFinite(enteredAt) ? Math.max(0, now - enteredAt) : 0;
  const currentPrice = feed.isFresh && feed.lastTick ? feed.lastTick.price : null;
  let winningNow = false;
  if (currentPrice !== null) {
    try {
      winningNow = didWin({
        type: position.type as ContractType,
        side: (position.side || position.vector) as ContractSide,
        digit: Number(position.digit || 0),
        entryPrice: Number(position.entryPrice),
        resetPrice: position.resetPrice ?? currentPrice,
        exitPrice: currentPrice,
      });
    } catch { winningNow = false; }
  }
  const floating = currentPrice === null ? null : Number((winningNow ? Number(position.payout || 0) - Number(position.stake || 0) : -Number(position.stake || 0)).toFixed(2));
  const durationLimitMs = duration * ({ s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 } as Record<string, number>)[unit] || duration * 500;
  const remaining = unit === "ticks"
    ? position.isDemo
      ? (position.finalTick && feed.lastTick ? `${Math.max(0, Number(position.finalTick) - feed.lastTick.tick)} ticks left` : "Waiting for ticks")
      : `Settles after ${duration} Deriv ticks`
    : elapsedMs >= durationLimitMs ? "Settlement pending" : `${elapsedLabel(0, durationLimitMs - elapsedMs)} left`;
  return <tr className="border-t border-[#E7EFE8] text-[#263445]">
    <td className="px-4 py-3"><div className="font-semibold text-[#172B45]">{symbol}</div><div className="mt-1 text-[10px] text-[#788596]">{position.type || "Derived"} · {position.side || position.vector}</div></td>
    <td className="whitespace-nowrap px-4 py-3 text-[10px] tabular-nums">{formatDateTime(enteredAt)}</td>
    <td className="px-4 py-3 font-mono text-[10px]">{tradeTimeframe(position)}</td>
    <td className="px-4 py-3 font-mono tabular-nums">{formatNumber(Number(position.entryPrice || 0), { minimumFractionDigits: 2 })}</td>
    <td className="px-4 py-3 font-mono tabular-nums">{currentPrice === null ? "Feed unavailable" : formatNumber(currentPrice, { minimumFractionDigits: 2 })}</td>
    <td className={cn("px-4 py-3 font-mono font-bold tabular-nums", floating === null ? "text-[#788596]" : floating >= 0 ? "text-[#35B83A]" : "text-[#C43D3D]")}>{floating === null ? "—" : `${floating >= 0 ? "+" : "−"}$${formatNumber(Math.abs(floating), { minimumFractionDigits: 2 })}`}</td>
    <td className="whitespace-nowrap px-4 py-3 text-[10px] tabular-nums"><div>{elapsedLabel(enteredAt, now)}</div><div className="mt-1 text-[#788596]">{remaining}</div></td>
    <td className="px-4 py-3"><span className={cn("text-[9px] font-bold uppercase", feed.isFresh ? "text-[#35B83A]" : "text-[#B54708]")}>{feed.isFresh ? "Live feed" : "Feed stale"}</span></td>
    <td className="px-4 py-3"><button type="button" onClick={() => onClose(position)} disabled={closing} className="whitespace-nowrap border border-[#C43D3D]/30 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#C43D3D] hover:bg-[#C43D3D]/5 disabled:opacity-50">{closing ? "Closing…" : "Cash out early"}</button></td>
  </tr>;
}

export default function TradeHistoryPage() {
  const { t, formatNumber, locale } = useTranslation();
  const { mode: accountMode, user, db } = useAccountMode();
  const { all, closed, open, pending, loading } = usePositions(accountMode);
  const history = closed as Trade[];
  const [quotes, setQuotes] = useState<Record<string, PriceSnapshot>>({});
  const [now, setNow] = useState(Date.now());
  const [view, setView] = useState<View>("ALL");
  const [closingId, setClosingId] = useState<string | null>(null);
  const [confirmingPosition, setConfirmingPosition] = useState<Position | null>(null);
  const [actionError, setActionError] = useState("");
  const columnHelper = createColumnHelper<DataTableFeatures, Trade>();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const standardOpen = useMemo(() => open.filter(position => position.kind !== "DERIVED"), [open]);
  const symbols = useMemo(() => Array.from(new Set(standardOpen.map(position => position.instrument).filter(Boolean))), [standardOpen]);
  useEffect(() => {
    let active = true;
    let busy = false;
    const refresh = async () => {
      if (busy || !symbols.length) return;
      busy = true;
      const results = await Promise.all(symbols.map(async symbol => [symbol, await fetchLivePrice(symbol)] as const));
      if (active) setQuotes(previous => {
        const next = { ...previous };
        for (const [symbol, quote] of results) {
          // Never treat the market-service's synthetic client fallback as an executable quote.
          if (quote.provider !== "Client Fallback Node" && isFreshQuote(quote, 120_000)) next[symbol] = quote;
        }
        return next;
      });
      busy = false;
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [symbols]);

  const sideLabel = (vector: string) => {
    if (vector === "CALL") return c(locale, "call");
    if (vector === "PUT") return c(locale, "put");
    if (vector === "BUY") return c(locale, "buyLong");
    if (vector === "SELL") return c(locale, "sellShort");
    return vector;
  };

  const handleClose = useCallback(async (position: Position) => {
    if (!user || !position?.id || closingId) return;
    setClosingId(position.id);
    setActionError("");
    try {
      if (position.kind === "DERIVED") {
        const token = await user.getIdToken();
        const endpoint = position.isDemo
          ? `/api/derived/contracts/${encodeURIComponent(position.id)}/close`
          : `/api/derived/live/contracts/${encodeURIComponent(position.id)}/close`;
        const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || payload.ok !== true) throw new Error(payload.error || "The contract could not be closed.");
      } else if (position.isDemo) {
        const quote = quotes[position.instrument];
        if (!quote || quote.provider === "Client Fallback Node" || !isFreshQuote(quote, 120_000)) throw new Error("A fresh market quote is required before this trade can be closed.");
        const result = await closeTrade(db, user.uid, position, quote.price, "Closed by user from My Trades");
        if ("error" in result) throw new Error(result.error);
      } else {
        const token = await user.getIdToken();
        const response = await fetch(`/api/trade/live/orders/${encodeURIComponent(position.id)}/close`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || payload.ok !== true) throw new Error(payload.error || "The trade could not be closed.");
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The trade could not be closed.");
    } finally {
      setClosingId(null);
    }
  }, [user, db, quotes, closingId]);

  const exportHistory = () => {
    const rows = [
      ["Reference", "Instrument", "Side", "Stake", "Profit / loss", "Status", "Opened at", "Closed at", "Timeframe"],
      ...history.map(trade => [trade.id, trade.instrument, sideLabel(trade.vector), Number(trade.stake || 0).toFixed(2), Number(trade.profit || 0).toFixed(2), "Closed", formatDateTime(Number(trade.openedAt ?? trade.timestamp)), trade.closedAt ? new Date(trade.closedAt).toISOString() : "", tradeTimeframe(trade)])
    ];
    const csv = "\uFEFF" + rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `varban-trades-${accountMode.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const columns = columnHelper.columns([
    columnHelper.accessor("id", { header: "Reference", cell: info => <span className="font-mono text-[11px] text-[#788596]">{info.getValue().slice(0, 8).toUpperCase()}</span> }),
    columnHelper.accessor("instrument", { header: "Instrument", cell: info => <span className="font-semibold text-[#172B45]">{info.getValue()}</span> }),
    columnHelper.accessor("vector", { header: "Side", cell: info => <span className={cn("rounded-md border px-2 py-0.5 text-[10px] font-semibold", info.getValue() === "CALL" || info.getValue() === "BUY" ? "border-[#B9E5BC] bg-[#E7F7E8] text-[#248F29]" : "border-[#F3D1D4] bg-[#FDF2F3] text-[#DC2626]")}>{sideLabel(info.getValue())}</span> }),
    columnHelper.accessor("stake", { header: () => <div className="text-right">Stake</div>, cell: info => <div className="text-right font-mono text-[#172B45]">${formatNumber(info.getValue(), { minimumFractionDigits: 2 })}</div> }),
    columnHelper.accessor("profit", { header: () => <div className="text-right">Profit / loss</div>, cell: info => { const value = Number(info.getValue() || 0); return <div className={cn("text-right font-mono font-semibold", value >= 0 ? "text-[#248F29]" : "text-[#DC2626]")}>{value >= 0 ? "+" : "−"}$${formatNumber(Math.abs(value), { minimumFractionDigits: 2 })}</div>; } }),
    columnHelper.accessor("timestamp", { header: "Opened at", cell: info => <span className="whitespace-nowrap text-xs text-[#788596]">{formatDateTime(Number(info.row.original.openedAt ?? info.getValue()))}</span> }),
    columnHelper.accessor("closedAt", { header: "Closed at", cell: info => <span className="whitespace-nowrap text-xs text-[#788596]">{formatDateTime(info.getValue())}</span> }),
    columnHelper.display({ id: "timeframe", header: "Timeframe", cell: info => <span className="text-xs text-[#788596]">{tradeTimeframe(info.row.original)}</span> }),
  ]);

  const filteredClosed = view === "OPEN" || view === "PENDING" ? [] : history;
  const filteredOpen = view === "CLOSED" ? [] : open;
  const filteredPending = view === "OPEN" || view === "CLOSED" ? [] : pending;
  const standardOpenRows = filteredOpen.filter(position => position.kind !== "DERIVED");
  const derivedOpenRows = filteredOpen.filter(position => position.kind === "DERIVED");

  return (
    <AuthedLayout title={t("pages.historyTitle")} subtitle={`${accountMode} account · Live positions and complete execution history`}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[{label:"All trades",value:all.length},{label:"Live / open",value:open.length},{label:"Pending",value:pending.length},{label:"Closed",value:closed.length}].map(item=><div key={item.label} className="rounded-xl border border-[#DDE8DF] bg-white p-5"><div className="text-xs font-medium text-[#788596]">{item.label}</div><div className="mt-2 text-2xl font-bold text-[#172B45] tabular-nums">{item.value}</div></div>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[#DDE8DF] bg-white p-1">
            {(["ALL","OPEN","PENDING","CLOSED"] as View[]).map(tab=><button key={tab} type="button" onClick={()=>setView(tab)} className={cn("rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",view===tab?"bg-[#E7F7E8] text-[#248F29]":"text-[#788596] hover:bg-[#F2FAF3] hover:text-[#172B45]")}>{tab==="ALL"?"All trades":tab==="OPEN"?"Live / open":tab==="PENDING"?"Pending": "Closed"}</button>)}
          </div>
          <button type="button" onClick={exportHistory} disabled={history.length === 0} className="flex h-10 items-center gap-2 rounded-lg border border-[#DDE8DF] bg-white px-4 text-xs font-semibold text-[#172B45] transition-colors hover:bg-[#F0F8F2] disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-3.5 w-3.5" />Export CSV</button>
        </div>
        {actionError && <div role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3.5 text-xs text-[#DC2626]">{actionError}</div>}
        {(view==="ALL"||view==="OPEN")&&<section className="overflow-hidden rounded-xl border border-[#DDE8DF] bg-white">
          <div className="flex items-center justify-between border-b border-[#DDE8DF] px-5 py-4"><div className="flex items-center gap-2"><Activity className="h-4 w-4 text-[#35B83A]"/><h2 className="text-sm font-semibold text-[#172B45]">Live and open trades</h2></div><span className="rounded-full bg-[#E7F7E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#248F29]">{filteredOpen.length} active</span></div>
          {loading?<p className="p-5 text-xs text-[#788596]">Synchronizing positions…</p>:filteredOpen.length===0?<p className="p-5 text-xs text-[#788596]">No open trades in this account mode.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[1120px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr>{["Instrument / side","Entry date & time","Timeframe","Entry price","Live price","Margin / stake","Market P/L","Time running","Quote status","Action"].map(label=><th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#E7EFE8]">
            {standardOpenRows.map(position=>{const quote=quotes[position.instrument];const fresh=!!quote&&quote.provider!=="Client Fallback Node"&&isFreshQuote(quote,120_000,now);const size=Number(position.positionSize??position.stake??0);const direction=position.vector==="BUY"?1:-1;const pnl=fresh&&position.entryPrice>0?(position.kind==="DURATION"?(direction*(quote.price-position.entryPrice)>0?Number(position.payout??Number(position.stake||0)*1.85)-Number(position.stake||0):-Number(position.stake||0)):size*direction*(quote.price-position.entryPrice)/position.entryPrice):null;const entryAt=Number(position.entryAt??position.openedAt??position.timestamp);return <tr key={position.id} className="text-[#263445] hover:bg-[#F7FBF8]"><td className="px-4 py-3"><div className="font-semibold text-[#172B45]">{position.instrument}</div><div className="mt-0.5 text-[11px] text-[#788596]">{sideLabel(position.vector)} · {String(position.id).slice(0,8).toUpperCase()}</div></td><td className="whitespace-nowrap px-4 py-3 text-[11px] tabular-nums">{formatDateTime(entryAt)}</td><td className="px-4 py-3 text-[11px]">{tradeTimeframe(position)}</td><td className="px-4 py-3 font-mono tabular-nums">{formatNumber(Number(position.entryPrice||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 font-mono tabular-nums">{fresh?formatNumber(quote.price,{minimumFractionDigits:2}):"Waiting for verified quote"}</td><td className="px-4 py-3 font-mono tabular-nums">${formatNumber(Number(position.marginUsed??position.margin??position.stake??0),{minimumFractionDigits:2})}</td><td className={cn("px-4 py-3 font-mono font-semibold tabular-nums",pnl===null?"text-[#788596]":pnl>=0?"text-[#248F29]":"text-[#DC2626]")}>{pnl===null?"—":`${pnl>=0?"+":"−"}$${formatNumber(Math.abs(pnl),{minimumFractionDigits:2})}`}</td><td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums">{Number.isFinite(entryAt)?elapsedLabel(entryAt,now):"—"}</td><td className="px-4 py-3"><span className={cn("text-[11px] font-semibold",fresh?"text-[#248F29]":"text-[#B45309]")}>{fresh?"Live":"Stale / unavailable"}</span></td><td className="px-4 py-3"><button type="button" onClick={()=>setConfirmingPosition(position)} disabled={closingId!==null} className="whitespace-nowrap rounded-lg border border-[#F3D1D4] px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FDF2F3] disabled:opacity-50">{closingId===position.id?"Closing…":position.kind==="DERIVED"?"Cash out early":"Close trade"}</button></td></tr>})}
            {derivedOpenRows.map(position=><DerivedLiveRow key={position.id} position={position} now={now} formatNumber={formatNumber} onClose={p=>setConfirmingPosition(p)} closing={closingId===position.id}/>)}
          </tbody></table></div>}
        </section>}
        {(view==="ALL"||view==="PENDING")&&<section className="overflow-hidden rounded-xl border border-[#DDE8DF] bg-white"><div className="border-b border-[#DDE8DF] px-5 py-4 text-sm font-semibold text-[#172B45]">Pending orders</div>{filteredPending.length===0?<p className="p-5 text-xs text-[#788596]">No pending orders.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="border-b border-[#DDE8DF] bg-[#F7FBF8] text-[11px] font-semibold text-[#788596]"><tr>{["Instrument","Side","Order type","Trigger price","Stake","Placed at"].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{filteredPending.map(p=><tr key={p.id} className="border-t border-[#E7EFE8] hover:bg-[#F7FBF8]"><td className="px-4 py-3 font-semibold text-[#172B45]">{p.instrument}</td><td className="px-4 py-3">{sideLabel(p.vector)}</td><td className="px-4 py-3">{p.orderType||"Pending"}</td><td className="px-4 py-3 font-mono">{formatNumber(Number(p.limitPrice??p.entryPrice??0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 font-mono">${formatNumber(Number(p.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-[11px] text-[#788596]">{formatDateTime(Number(p.timestamp))}</td></tr>)}</tbody></table></div>}</section>}
        {(view==="ALL"||view==="CLOSED")&&<section><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-[#172B45]">Closed trade history</h2><span className="text-xs font-medium text-[#788596]">{filteredClosed.length} records</span></div><DataTable columns={columns as any} data={filteredClosed} filterColumn="instrument" filterPlaceholder={c(locale,"searchInstrument")}/></section>}
        {confirmingPosition && <div className="fixed inset-0 z-[500] flex items-center justify-center bg-[#172B45]/45 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="close-trade-title" className="w-full max-w-md rounded-2xl border border-[#DDE8DF] bg-white p-6 shadow-xl"><h2 id="close-trade-title" className="text-base font-semibold text-[#172B45]">Confirm trade close</h2><p className="mt-2.5 text-xs leading-relaxed text-[#263445]">You are about to close <strong>{confirmingPosition.instrument}</strong> ({sideLabel(confirmingPosition.vector || confirmingPosition.side || "")}) in your {accountMode} account. The execution service will calculate and record the final result.</p><div className="mt-4 flex items-center justify-between border-y border-[#E7EFE8] py-3 text-xs"><span className="text-[#788596]">Stake / margin</span><strong className="font-mono text-[#172B45]">${formatNumber(Number(confirmingPosition.stake || 0), {minimumFractionDigits:2})}</strong></div><div className="mt-5 flex justify-end gap-2.5"><button type="button" onClick={()=>setConfirmingPosition(null)} className="h-9 rounded-lg border border-[#DDE8DF] px-4 text-xs font-semibold text-[#263445] hover:bg-[#F0F8F2]">Cancel</button><button type="button" onClick={()=>{const selected=confirmingPosition;setConfirmingPosition(null);void handleClose(selected);}} className="h-9 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C]">Confirm close</button></div></section></div>}
        <div className="flex items-center gap-3 rounded-xl border border-[#DDE8DF] bg-white p-4 text-[#788596]"><AlertCircle className="h-4 w-4 shrink-0 text-[#35B83A]"/><p className="text-xs leading-relaxed">Live P/L is indicative and shown only while a verified fresh market feed is available. Final P/L is recorded by the execution and settlement service when a trade closes.</p></div>

      </div>
    </AuthedLayout>
  );
}
