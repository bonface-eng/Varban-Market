'use client';

import { useMemo, useState } from "react";
import { collection, deleteDoc, doc, query, setDoc } from "firebase/firestore";
import { Activity, Plus, Search, Star } from "lucide-react";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { Instrument } from "@/app/lib/instruments";

type Props = { instruments: Instrument[]; activeSymbol: string; livePrice?: number | null; feedStatus?: string; onSelect: (instrument: Instrument) => void };

export default function DerivedWatchlistPanel({ instruments, activeSymbol, livePrice, feedStatus, onSelect }: Props) {
  const { user } = useUser();
  const db = useFirestore();
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const listQuery = useMemo(() => user?.uid && db ? query(collection(db, "users/" + user.uid + "/derivedWatchlist")) : null, [db, user?.uid]);
  const { data, loading } = useCollection<any>(listQuery);
  const saved = data || [];
  const savedSymbols = useMemo(() => new Set(saved.map((item: any) => item.symbol)), [saved]);
  const candidates = useMemo(() => instruments.filter(item => item.symbol.toLowerCase().includes(search.toLowerCase()) || item.name.toLowerCase().includes(search.toLowerCase())), [instruments, search]);

  const toggle = async (instrument: Instrument) => {
    if (!db || !user?.uid) return;
    const id = instrument.symbol.replace(/\//g, "_");
    const reference = doc(db, "users/" + user.uid + "/derivedWatchlist", id);
    if (savedSymbols.has(instrument.symbol)) await deleteDoc(reference);
    else await setDoc(reference, { symbol: instrument.symbol, name: instrument.name, category: instrument.category, marketType: "DERIVED", timestamp: new Date().toISOString() });
  };

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#F0F8F2]">
      <header className="flex items-center justify-between border-b border-[#DDE8DF] bg-white px-4 py-3"><div><h2 className="text-xs font-bold uppercase tracking-widest text-[#172B45]">Derived watchlist</h2><p className="mt-1 text-[10px] text-[#788596]">{saved.length} saved instruments</p></div><button type="button" onClick={() => setPickerOpen(true)} className="inline-flex min-h-10 items-center gap-2 border border-[#DDE8DF] bg-white px-3 text-[10px] font-semibold text-[#263445]"><Plus className="h-4 w-4" /> Add market</button></header>
      <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#E7EFE8]">
        {loading ? <p className="p-6 text-center text-xs text-[#788596]">Loading Derived watchlist…</p> : saved.length === 0 ? <div className="px-6 py-16 text-center"><Star className="mx-auto h-7 w-7 text-[#788596]" /><p className="mt-3 text-xs font-semibold text-[#263445]">No saved Derived markets</p><p className="mt-1 text-[10px] text-[#788596]">Save synthetic indices for quick access from this terminal.</p><button type="button" onClick={() => setPickerOpen(true)} className="mt-4 min-h-10 border border-[#DDE8DF] px-4 text-[10px] font-semibold text-[#263445]">Add instruments</button></div> : saved.map((item: any) => {
          const instrument = instruments.find(entry => entry.symbol === item.symbol);
          const selected = item.symbol === activeSymbol;
          return <div key={item.id || item.symbol} className="flex items-center gap-3 bg-white px-4 py-3"><button type="button" onClick={() => instrument && onSelect(instrument)} className="flex min-w-0 flex-1 items-center gap-3 text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#DDE8DF] bg-[#F7FBF7] text-[#263445]"><Activity className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-[#172B45]">{item.symbol}</span><span className="block truncate text-[10px] text-[#788596]">{item.name}</span></span><span className="text-right"><span className="block font-mono text-xs font-semibold text-[#172B45]">{selected && livePrice != null ? livePrice.toLocaleString(undefined, { maximumFractionDigits: 6 }) : "—"}</span><span className="block text-[10px] text-[#788596]">{selected ? (feedStatus === "open" ? "Live tick" : "Selected market") : "Tap to open"}</span></span></button><button type="button" aria-label={"Remove " + item.symbol + " from Derived watchlist"} onClick={() => toggle({ symbol: item.symbol, name: item.name, category: "Synthetic Indices" } as Instrument)} className="flex h-10 w-10 shrink-0 items-center justify-center text-[#173D66]"><Star className="h-4 w-4 fill-current" /></button></div>;
        })}
      </div>
      {pickerOpen && <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-[#172B45]/45 sm:items-center" role="dialog" aria-modal="true" aria-label="Add Derived markets"><div className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-[#E7EFE8] px-4 py-3"><div><h3 className="text-sm font-semibold text-[#172B45]">Add Derived markets</h3><p className="text-[10px] text-[#788596]">Saved only to your Derived watchlist</p></div><button type="button" onClick={() => setPickerOpen(false)} aria-label="Close picker" className="flex h-10 w-10 items-center justify-center text-[#788596]">×</button></div>
        <div className="p-3"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788596]" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search Derived markets" className="h-11 w-full border border-[#DDE8DF] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#788596]" /></div></div>
        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#E7EFE8]">{candidates.map(instrument => <button key={instrument.symbol} type="button" onClick={() => toggle(instrument)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left"><span className="flex h-9 w-9 items-center justify-center border border-[#DDE8DF] bg-[#F7FBF7] text-[#263445]"><Activity className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-[#172B45]">{instrument.symbol}</span><span className="block text-[10px] text-[#788596]">{instrument.name}</span></span>{savedSymbols.has(instrument.symbol) ? <Star className="h-4 w-4 fill-current text-[#173D66]" /> : <Plus className="h-4 w-4 text-[#788596]" />}</button>)}</div>
      </div></div>}
    </section>
  );
}
