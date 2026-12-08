'use client';

import { useMemo, useState } from "react";
import { collection, deleteDoc, doc, query, setDoc } from "firebase/firestore";
import { Plus, Search, Star } from "lucide-react";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { Instrument } from "@/app/lib/instruments";
import { MarketIcon } from "@/components/MarketIcon";
import { cn } from "@/app/lib/utils";

type Quote = { price: number; percent: number; status?: string };
type Props = { instruments: Instrument[]; livePrices: Record<string, Quote>; onSelect: (instrument: Instrument) => void };

export default function ForexWatchlistPanel({ instruments, livePrices, onSelect }: Props) {
  const { user } = useUser();
  const db = useFirestore();
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const listQuery = useMemo(() => user?.uid && db ? query(collection(db, "users/" + user.uid + "/forexWatchlist")) : null, [db, user?.uid]);
  const { data, loading } = useCollection<any>(listQuery);
  const saved = data || [];
  const savedSymbols = useMemo(() => new Set(saved.map((item: any) => item.symbol)), [saved]);
  const candidates = useMemo(() => instruments.filter(item => item.category === "Forex" && (item.symbol.toLowerCase().includes(search.toLowerCase()) || item.name.toLowerCase().includes(search.toLowerCase()))), [instruments, search]);

  const toggle = async (instrument: Instrument) => {
    if (!db || !user?.uid) return;
    const id = instrument.symbol.replace(/\//g, "_");
    const reference = doc(db, "users/" + user.uid + "/forexWatchlist", id);
    if (savedSymbols.has(instrument.symbol)) await deleteDoc(reference);
    else await setDoc(reference, { symbol: instrument.symbol, name: instrument.name, category: instrument.category, marketType: "FOREX", timestamp: new Date().toISOString() });
  };

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#F7F7F5]">
      <header className="flex items-center justify-between border-b border-[#E4E4E4] bg-white px-4 py-3">
        <div><h2 className="text-xs font-bold uppercase tracking-widest text-[#101828]">Forex watchlist</h2><p className="mt-1 text-[10px] text-[#667085]">{saved.length} saved currency pairs</p></div>
        <button type="button" onClick={() => setPickerOpen(true)} className="inline-flex min-h-10 items-center gap-2 border border-[#D0D5DD] bg-white px-3 text-[10px] font-semibold text-[#344054]"><Plus className="h-4 w-4" /> Add pair</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#EAECF0]">
        {loading ? <p className="p-6 text-center text-xs text-[#667085]">Loading Forex watchlist…</p> : saved.length === 0 ? (
          <div className="px-6 py-16 text-center"><Star className="mx-auto h-7 w-7 text-[#98A2B3]" /><p className="mt-3 text-xs font-semibold text-[#344054]">No saved Forex pairs</p><p className="mt-1 text-[10px] text-[#667085]">Add currency pairs to keep them close while you trade.</p><button type="button" onClick={() => setPickerOpen(true)} className="mt-4 min-h-10 border border-[#D0D5DD] px-4 text-[10px] font-semibold text-[#344054]">Add pairs</button></div>
        ) : saved.map((item: any) => {
          const instrument = instruments.find(entry => entry.symbol === item.symbol);
          const quote = livePrices[item.symbol];
          return <div key={item.id || item.symbol} className="flex items-center gap-3 bg-white px-4 py-3">
            <button type="button" onClick={() => instrument && onSelect(instrument)} className="flex min-w-0 flex-1 items-center gap-3 text-left"><MarketIcon symbol={item.symbol} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-[#101828]">{item.symbol}</span><span className="block truncate text-[10px] text-[#667085]">{item.name}</span></span><span className="text-right"><span className="block font-mono text-xs font-semibold text-[#101828]">{quote?.price > 0 ? quote.price.toLocaleString(undefined, { maximumFractionDigits: 6 }) : "—"}</span><span className={cn("block text-[10px] font-semibold", (quote?.percent || 0) >= 0 ? "text-[#16835B]" : "text-[#C43D3D]")}>{quote?.percent == null ? "—" : (quote.percent >= 0 ? "+" : "") + quote.percent + "%"}</span></span></button>
            <button type="button" aria-label={"Remove " + item.symbol + " from Forex watchlist"} onClick={() => toggle({ symbol: item.symbol, name: item.name, category: "Forex" } as Instrument)} className="flex h-10 w-10 shrink-0 items-center justify-center text-[#173D66]"><Star className="h-4 w-4 fill-current" /></button>
          </div>;
        })}
      </div>
      {pickerOpen && <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-[#101828]/45 sm:items-center" role="dialog" aria-modal="true" aria-label="Add Forex pairs"><div className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-[#EAECF0] px-4 py-3"><div><h3 className="text-sm font-semibold text-[#101828]">Add Forex pairs</h3><p className="text-[10px] text-[#667085]">Saved only to your Forex watchlist</p></div><button type="button" onClick={() => setPickerOpen(false)} aria-label="Close picker" className="flex h-10 w-10 items-center justify-center text-[#667085]">×</button></div>
        <div className="p-3"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search currency pairs" className="h-11 w-full border border-[#D0D5DD] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#667085]" /></div></div>
        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#EAECF0]">{candidates.map(instrument => <button key={instrument.symbol} type="button" onClick={() => toggle(instrument)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left"><MarketIcon symbol={instrument.symbol} size="sm" /><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-[#101828]">{instrument.symbol}</span><span className="block text-[10px] text-[#667085]">{instrument.name}</span></span>{savedSymbols.has(instrument.symbol) ? <Star className="h-4 w-4 fill-current text-[#173D66]" /> : <Plus className="h-4 w-4 text-[#667085]" />}</button>)}{candidates.length === 0 && <p className="p-6 text-center text-xs text-[#667085]">No Forex pairs match this search.</p>}</div>
      </div></div>}
    </section>
  );
}
