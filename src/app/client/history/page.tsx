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
import PageTutorial, { TutorialStep } from "@/components/shared/PageTutorial";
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
  return <tr className="border-t border-[#EAECF0] text-[#344054]">
    <td className="px-4 py-3"><div className="font-semibold text-[#101828]">{symbol}</div><div className="mt-1 text-[10px] text-[#667085]">{position.type || "Derived"} · {position.side || position.vector}</div></td>
    <td className="whitespace-nowrap px-4 py-3 text-[10px] tabular-nums">{formatDateTime(enteredAt)}</td>
    <td className="px-4 py-3 font-mono text-[10px]">{tradeTimeframe(position)}</td>
    <td className="px-4 py-3 font-mono tabular-nums">{formatNumber(Number(position.entryPrice || 0), { minimumFractionDigits: 2 })}</td>
    <td className="px-4 py-3 font-mono tabular-nums">{currentPrice === null ? "Feed unavailable" : formatNumber(currentPrice, { minimumFractionDigits: 2 })}</td>
    <td className={cn("px-4 py-3 font-mono font-bold tabular-nums", floating === null ? "text-[#667085]" : floating >= 0 ? "text-[#16835B]" : "text-[#C43D3D]")}>{floating === null ? "—" : `${floating >= 0 ? "+" : "−"}$${formatNumber(Math.abs(floating), { minimumFractionDigits: 2 })}`}</td>
    <td className="whitespace-nowrap px-4 py-3 text-[10px] tabular-nums"><div>{elapsedLabel(enteredAt, now)}</div><div className="mt-1 text-[#667085]">{remaining}</div></td>
    <td className="px-4 py-3"><span className={cn("text-[9px] font-bold uppercase", feed.isFresh ? "text-[#16835B]" : "text-[#B54708]")}>{feed.isFresh ? "Live feed" : "Feed stale"}</span></td>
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
    columnHelper.accessor("id", { header: "Reference", cell: info => <span className="font-mono text-[#6B7280]">{info.getValue().slice(0, 8).toUpperCase()}</span> }),
    columnHelper.accessor("instrument", { header: "Instrument", cell: info => <span className="font-bold text-[#0A0A0A]">{info.getValue()}</span> }),
    columnHelper.accessor("vector", { header: "Side", cell: info => <span className={cn("border px-1.5 py-0.5 text-[9px] font-bold", info.getValue() === "CALL" || info.getValue() === "BUY" ? "border-[#16835B] text-[#16835B]" : "border-[#C43D3D] text-[#C43D3D]")}>{sideLabel(info.getValue())}</span> }),
    columnHelper.accessor("stake", { header: () => <div className="text-right">Stake</div>, cell: info => <div className="text-right font-mono text-[#0A0A0A]">${formatNumber(info.getValue(), { minimumFractionDigits: 2 })}</div> }),
    columnHelper.accessor("profit", { header: () => <div className="text-right">Profit / loss</div>, cell: info => { const value = Number(info.getValue() || 0); return <div className={cn("text-right font-mono font-bold", value >= 0 ? "text-[#16835B]" : "text-[#C43D3D]")}>{value >= 0 ? "+" : "−"}${formatNumber(Math.abs(value), { minimumFractionDigits: 2 })}</div>; } }),
    columnHelper.accessor("timestamp", { header: "Opened at", cell: info => <span className="whitespace-nowrap text-xs text-[#667085]">{formatDateTime(Number(info.row.original.openedAt ?? info.getValue()))}</span> }),
    columnHelper.accessor("closedAt", { header: "Closed at", cell: info => <span className="whitespace-nowrap text-xs text-[#667085]">{formatDateTime(info.getValue())}</span> }),
    columnHelper.display({ id: "timeframe", header: "Timeframe", cell: info => <span className="text-xs text-[#667085]">{tradeTimeframe(info.row.original)}</span> }),
  ]);

  const historyTutorialSteps: TutorialStep[] = [
    { selector: "#tour-trades-filters", title: "Filter your trade activity", description: "Switch between all trades, live/open positions, pending orders and closed history. The list is scoped to the selected REAL or DEMO account mode." },
    { selector: "#tour-trades-open", title: "Monitor live positions", description: "Review entry time, trade timeframe, verified live price, margin, running market P/L and elapsed time. P/L is shown only when the quote is fresh." },
    { selector: "#tour-trades-pending", title: "Review pending orders", description: "Check the instrument, direction, order type, trigger price, stake and time an order was placed before it fills." },
    { selector: "#tour-trades-closed", title: "Reconcile closed trades", description: "Review the final recorded outcome, profit or loss, entry and close times, and the original trade timeframe." },
  ];

  const filteredClosed = view === "OPEN" || view === "PENDING" ? [] : history;
  const filteredOpen = view === "CLOSED" ? [] : open;
  const filteredPending = view === "OPEN" || view === "CLOSED" ? [] : pending;
  const standardOpenRows = filteredOpen.filter(position => position.kind !== "DERIVED");
  const derivedOpenRows = filteredOpen.filter(position => position.kind === "DERIVED");

  return (
    <AuthedLayout title={t("pages.historyTitle")} subtitle={`${accountMode} account · Live positions and complete execution history`}>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[{label:"All trades",value:all.length},{label:"Live / open",value:open.length},{label:"Pending",value:pending.length},{label:"Closed",value:closed.length}].map(item=><div key={item.label} className="border border-[#E4E4E4] bg-white p-4"><div className="text-[9px] font-bold uppercase tracking-widest text-[#667085]">{item.label}</div><div className="mt-2 font-mono text-2xl font-semibold text-[#101828]">{item.value}</div></div>)}
        </div>
        <div id="tour-trades-filters" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap border-b border-[#E4E4E4]">
            {(["ALL","OPEN","PENDING","CLOSED"] as View[]).map(tab=><button key={tab} type="button" onClick={()=>setView(tab)} className={cn("border-b-2 px-4 py-3 text-[10px] font-bold uppercase tracking-widest",view===tab?"border-[#0055FF] text-[#0055FF]":"border-transparent text-[#667085] hover:text-[#101828]")}>{tab==="ALL"?"All trades":tab==="OPEN"?"Live / open":tab==="PENDING"?"Pending": "Closed"}</button>)}
          </div>
          <button type="button" onClick={exportHistory} disabled={history.length === 0} className="flex items-center gap-2 border border-[#E4E4E4] bg-white px-5 py-2 text-[10px] font-bold uppercase tracking-widest shadow-sm transition-all hover:bg-[#F7F7F5] disabled:cursor-not-allowed disabled:opacity-50"><Download className="h-3 w-3" />Export CSV</button>
        </div>
        {actionError && <div role="alert" className="border border-[#C43D3D]/30 bg-[#C43D3D]/5 p-3 text-xs text-[#B42318]">{actionError}</div>}
        {(view==="ALL"||view==="OPEN")&&<section id="tour-trades-open" className="overflow-hidden border border-[#E4E4E4] bg-white">
          <div className="flex items-center justify-between border-b border-[#E4E4E4] px-4 py-3"><div className="flex items-center gap-2"><Activity className="h-4 w-4 text-[#16835B]"/><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Live and open trades</h2></div><span className="font-mono text-[10px] text-[#667085]">{filteredOpen.length} active</span></div>
          {loading?<p className="p-5 text-xs text-[#667085]">Synchronizing positions…</p>:filteredOpen.length===0?<p className="p-5 text-xs text-[#667085]">No open trades in this account mode.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[1120px] text-left text-xs"><thead className="bg-[#F8FAFC] text-[9px] uppercase tracking-wider text-[#667085]"><tr>{["Instrument / side","Entry date & time","Timeframe","Entry price","Live price","Margin / stake","Market P/L","Time running","Quote status","Action"].map(label=><th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#EAECF0]">
            {standardOpenRows.map(position=>{const quote=quotes[position.instrument];const fresh=!!quote&&quote.provider!=="Client Fallback Node"&&isFreshQuote(quote,120_000,now);const size=Number(position.positionSize??position.stake??0);const direction=position.vector==="BUY"?1:-1;const pnl=fresh&&position.entryPrice>0?(position.kind==="DURATION"?(direction*(quote.price-position.entryPrice)>0?Number(position.payout??Number(position.stake||0)*1.85)-Number(position.stake||0):-Number(position.stake||0)):size*direction*(quote.price-position.entryPrice)/position.entryPrice):null;const entryAt=Number(position.entryAt??position.openedAt??position.timestamp);return <tr key={position.id} className="text-[#344054]"><td className="px-4 py-3"><div className="font-semibold text-[#101828]">{position.instrument}</div><div className="mt-1 text-[10px] text-[#667085]">{sideLabel(position.vector)} · {String(position.id).slice(0,8).toUpperCase()}</div></td><td className="whitespace-nowrap px-4 py-3 text-[10px] tabular-nums">{formatDateTime(entryAt)}</td><td className="px-4 py-3 text-[10px]">{tradeTimeframe(position)}</td><td className="px-4 py-3 font-mono tabular-nums">{formatNumber(Number(position.entryPrice||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 font-mono tabular-nums">{fresh?formatNumber(quote.price,{minimumFractionDigits:2}):"Waiting for verified quote"}</td><td className="px-4 py-3 font-mono tabular-nums">${formatNumber(Number(position.marginUsed??position.margin??position.stake??0),{minimumFractionDigits:2})}</td><td className={cn("px-4 py-3 font-mono font-bold tabular-nums",pnl===null?"text-[#667085]":pnl>=0?"text-[#16835B]":"text-[#C43D3D]")}>{pnl===null?"—":`${pnl>=0?"+":"−"}$${formatNumber(Math.abs(pnl),{minimumFractionDigits:2})}`}</td><td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] tabular-nums">{Number.isFinite(entryAt)?elapsedLabel(entryAt,now):"—"}</td><td className="px-4 py-3"><span className={cn("text-[9px] font-bold uppercase",fresh?"text-[#16835B]":"text-[#B54708]")}>{fresh?"Live":"Stale / unavailable"}</span></td><td className="px-4 py-3"><button type="button" onClick={()=>setConfirmingPosition(position)} disabled={closingId!==null} className="whitespace-nowrap border border-[#C43D3D]/30 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#C43D3D] hover:bg-[#C43D3D]/5 disabled:opacity-50">{closingId===position.id?"Closing…":position.kind==="DERIVED"?"Cash out early":"Close trade"}</button></td></tr>})}
            {derivedOpenRows.map(position=><DerivedLiveRow key={position.id} position={position} now={now} formatNumber={formatNumber} onClose={p=>setConfirmingPosition(p)} closing={closingId===position.id}/>)}
          </tbody></table></div>}
        </section>}
        {(view==="ALL"||view==="PENDING")&&<section id="tour-trades-pending" className="overflow-hidden border border-[#E4E4E4] bg-white"><div className="border-b border-[#E4E4E4] px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-[#101828]">Pending orders</div>{filteredPending.length===0?<p className="p-4 text-xs text-[#667085]">No pending orders.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-[#F8FAFC] text-[9px] uppercase text-[#667085]"><tr>{["Instrument","Side","Order type","Trigger price","Stake","Placed at"].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{filteredPending.map(p=><tr key={p.id} className="border-t border-[#EAECF0]"><td className="px-4 py-3 font-semibold">{p.instrument}</td><td className="px-4 py-3">{sideLabel(p.vector)}</td><td className="px-4 py-3">{p.orderType||"Pending"}</td><td className="px-4 py-3 font-mono">{formatNumber(Number(p.limitPrice??p.entryPrice??0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 font-mono">${formatNumber(Number(p.stake||0),{minimumFractionDigits:2})}</td><td className="px-4 py-3 text-[10px]">{formatDateTime(Number(p.timestamp))}</td></tr>)}</tbody></table></div>}</section>}
        {(view==="ALL"||view==="CLOSED")&&<section id="tour-trades-closed"><div className="mb-3 flex items-center justify-between"><h2 className="text-[11px] font-bold uppercase tracking-widest text-[#101828]">Closed trade history</h2><span className="font-mono text-[10px] text-[#667085]">{filteredClosed.length} records</span></div><DataTable columns={columns as any} data={filteredClosed} filterColumn="instrument" filterPlaceholder={c(locale,"searchInstrument")}/></section>}
        {confirmingPosition && <div className="fixed inset-0 z-[500] flex items-center justify-center bg-[#101828]/45 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="close-trade-title" className="w-full max-w-md border border-[#E4E4E4] bg-white p-6 shadow-2xl"><h2 id="close-trade-title" className="text-sm font-bold uppercase tracking-widest text-[#101828]">Confirm trade close</h2><p className="mt-3 text-sm leading-6 text-[#475467]">You are about to close <strong>{confirmingPosition.instrument}</strong> ({sideLabel(confirmingPosition.vector || confirmingPosition.side || "")}) in your {accountMode} account. The execution service will calculate and record the final result.</p><div className="mt-4 flex items-center justify-between border-y border-[#EAECF0] py-3 text-xs"><span className="text-[#667085]">Stake / margin</span><strong className="font-mono text-[#101828]">${formatNumber(Number(confirmingPosition.stake || 0), {minimumFractionDigits:2})}</strong></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={()=>setConfirmingPosition(null)} className="border border-[#D0D5DD] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#475467]">Cancel</button><button type="button" onClick={()=>{const selected=confirmingPosition;setConfirmingPosition(null);void handleClose(selected);}} className="bg-[#C43D3D] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-[#A83232]">Confirm close</button></div></section></div>}
        <div className="flex items-center gap-3 border border-[#E4E4E4] bg-[#F7F7F5] p-4 text-[#6B7280]"><AlertCircle className="h-4 w-4 shrink-0 text-[#0055FF]"/><p className="text-[10px] font-bold uppercase tracking-widest leading-relaxed">Live P/L is indicative and shown only while a verified fresh market feed is available. Final P/L is recorded by the execution and settlement service when a trade closes.</p></div>
        <PageTutorial steps={historyTutorialSteps} storageKey="varban_tutorial_my_trades" delay={1400} />
      </div>
    </AuthedLayout>
  );
}
