"use client";

/**
 * @fileOverview Institutional Watchlist Registry.
 * Persisted in Firestore.
 * Fully localized for international markets.
 */

import { useMemo, useState, useEffect } from "react";
import { collection, query, doc, setDoc, deleteDoc } from "firebase/firestore";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Star, Sliders, X, Plus, Search, Check } from "lucide-react";
import Link from "next/link";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { fetchLivePrice, isFreshQuote } from "@/app/lib/market-service";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { AVAILABLE_INSTRUMENTS } from "@/app/lib/instruments";
import { cn } from "@/app/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function WatchlistPage() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, formatNumber, locale } = useTranslation();

  const watchlistQuery = useMemo(() => {
    if (!db || !user?.uid) return null;
    return query(collection(db, `users/${user.uid}/watchlist`));
  }, [db, user?.uid]);
  const { data: watchlistData, loading } = useCollection<any>(watchlistQuery);
  const watchlist = useMemo(() => watchlistData || [], [watchlistData]);
  const [prices, setPrices] = useState<Record<string, any>>({});

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const trackedSymbols = useMemo(() => {
    return new Set(watchlist.map((item: any) => item.symbol));
  }, [watchlist]);

  useEffect(() => {
    if (watchlist.length === 0) return;

    let active = true;
    const updatePrices = async () => {
      const newPrices: Record<string, any> = {};
      try {
        await Promise.all(watchlist.map(async (item: any) => {
          try {
            const data = await fetchLivePrice(item.symbol);
            newPrices[item.symbol] = isFreshQuote(data) ? data : null;
          } catch (e) {}
        }));
        if (active) setPrices(newPrices);
      } catch (err) {}
    };

    updatePrices();
    const interval = setInterval(updatePrices, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [watchlist]);

  const toggleSymbol = async (inst: any) => {
    if (!user?.uid || !db) return;

    try {
      if (trackedSymbols.has(inst.symbol)) {
        const existing = watchlist.find((w: any) => w.symbol === inst.symbol);
        const docId = existing?.id || String(inst.symbol).replace(/\//g, "_");
        await deleteDoc(doc(db, `users/${user.uid}/watchlist`, docId));
      } else {
        const docId = String(inst.symbol).replace(/\//g, "_");
        await setDoc(doc(db, `users/${user.uid}/watchlist`, docId), {
          symbol: inst.symbol,
          name: inst.name,
          category: inst.category,
          timestamp: new Date().toISOString()
        });
      }
    } catch (e) {}
  };

  const filteredInstruments = useMemo(() => {
    return AVAILABLE_INSTRUMENTS.filter((inst) => {
      const matchesCategory = selectedCategory === "All" || inst.category === selectedCategory;
      const matchesSearch = inst.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            inst.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, selectedCategory]);

  return (
    <AuthedLayout title={c(locale, "watchlistTitle")} subtitle={c(locale, "watchlistSubtitle")}>


      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[#DDE8DF]">
          <div>
            <h2 className="text-base font-semibold text-[#172B45]">{m(locale, "trackedMarkets")}</h2>
            <p className="text-xs text-[#788596] mt-0.5">{watchlist.length} {c(locale, "trackedMarkets").toLowerCase()}</p>
          </div>
          <button onClick={() => setIsAddModalOpen(true)} className="btn-institutional-primary h-10 px-4 flex items-center justify-center gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>{m(locale, "addMarket")}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? (
            [1, 2, 3, 4].map(i => (
              <Card key={i} className="bg-white border-[#DDE8DF] p-5 space-y-4">
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-4 w-4" />
                </div>
                <Skeleton className="h-4 w-24" />
                <div className="flex justify-between items-end">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-10 w-10" />
                </div>
              </Card>
            ))
          ) : watchlist.length === 0 ? (
            <Card className="bg-white border-[#DDE8DF] p-12 flex flex-col items-center justify-center text-[#788596] col-span-full">
              <Star className="w-9 h-9 mb-3 text-[#DDE8DF]" />
              <h3 className="text-sm font-semibold text-[#172B45] mb-3">{t('dashboard.emptyWatchlist')}</h3>
              <button onClick={() => setIsAddModalOpen(true)} className="btn-institutional-primary">{m(locale, "addFirstMarket")}</button>
            </Card>
          ) : (
            watchlist.map((item: any) => {
              const live = prices[item.symbol];
              const isPositive = live?.changePercent >= 0;
              return (
                <Card key={item.symbol} className="bg-white border-[#DDE8DF] p-5 group hover:border-[#35B83A] transition-colors relative overflow-hidden">
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div>
                      <span className="text-xs font-mono font-semibold bg-[#E7F7E8] text-[#248F29] px-2 py-0.5 rounded-md mb-1 inline-block">{item.symbol}</span>
                      <h4 className="text-xs text-[#788596] truncate max-w-[140px]">{item.name}</h4>
                    </div>
                    <button onClick={() => toggleSymbol(item)} className="text-[#788596] hover:text-[#DC2626] transition-colors p-1 rounded-md hover:bg-[#FDF2F3]"><X className="w-3.5 h-3.5" /></button>
                  </div>
                  <div className="flex justify-between items-end relative z-10">
                    <div>
                      <div className="text-xl font-bold text-[#172B45] tabular-nums">{live ? formatNumber(live.price, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "---"}</div>
                      {live && <div className={cn("flex items-center space-x-1 text-xs font-mono font-semibold mt-0.5", isPositive ? 'text-[#248F29]' : 'text-[#DC2626]')}><span>{isPositive ? "+" : ""}{live.changePercent}%</span></div>}
                    </div>
                    <Link href={`/client/terminal?symbol=${item.symbol}`} className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#F0F8F2] border border-[#DDE8DF] text-[#172B45] hover:bg-[#35B83A] hover:border-[#35B83A] hover:text-white transition-colors"><Sliders className="w-4 h-4" /></Link>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-[#172B45]/50 backdrop-blur-[2px] animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-[#DDE8DF] w-full max-w-xl shadow-xl overflow-hidden relative flex flex-col max-h-[calc(100dvh-1.5rem)]">
            <div className="px-5 py-4 border-b border-[#DDE8DF] flex justify-between items-center bg-white shrink-0">
              <h3 className="text-sm font-semibold text-[#172B45]">{m(locale, "addMarket")}</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="rounded-lg p-1.5 hover:bg-[#F0F8F2] transition-colors"><X className="w-4 h-4 text-[#788596]" /></button>
            </div>
            <div className="p-4 border-b border-[#DDE8DF] space-y-3 bg-white shrink-0">
              <div className="relative"><Search className="w-4 h-4 text-[#788596] absolute left-3 top-1/2 -translate-y-1/2" /><input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={c(locale, "searchMarkets")} className="w-full rounded-lg text-xs pl-9 pr-3 py-2.5 border border-[#DDE8DF] bg-[#F7FBF8] focus:bg-white focus:border-[#35B83A] focus:outline-none" /></div>
              <div className="flex space-x-1.5 overflow-x-auto no-scrollbar pb-1">{[{id:"All",label:c(locale,"allMarkets")},{id:"Crypto",label:m(locale,"crypto")},{id:"Forex",label:m(locale,"forex")},{id:"Commodities",label:m(locale,"commodities")},{id:"Equities",label:m(locale,"equities")}].map((cat) => (<button key={cat.id} onClick={() => setSelectedCategory(cat.id)} className={cn("rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors shrink-0", selectedCategory === cat.id ? "bg-[#E7F7E8] text-[#248F29] border-[#B9E5BC] font-semibold" : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F7FBF8]")}>{cat.label}</button>))}</div>
            </div>
            <div className="p-4 overflow-y-auto flex-grow divide-y divide-[#E7EFE8]">
              {filteredInstruments.map((inst) => {
                const isTracked = trackedSymbols.has(inst.symbol);
                return (
                  <div key={inst.symbol} className="py-3 flex items-center justify-between hover:bg-[#F7FBF8] px-2.5 rounded-lg transition-colors">
                    <div><span className="text-xs font-mono font-semibold text-[#172B45]">{inst.symbol}</span><p className="text-[11px] text-[#788596] mt-0.5">{inst.name}</p></div>
                    <button onClick={() => toggleSymbol(inst)} className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center space-x-1 border transition-colors", isTracked ? "bg-[#E7F7E8] border-[#B9E5BC] text-[#248F29]" : "bg-white border-[#DDE8DF] text-[#172B45] hover:bg-[#35B83A] hover:border-[#35B83A] hover:text-white")}>{isTracked ? <><Check className="w-3.5 h-3.5" /><span>{m(locale, "added")}</span></> : <><Plus className="w-3.5 h-3.5" /><span>{m(locale, "add")}</span></>}</button>
                  </div>
                );
              })}
            </div>
            <div className="px-5 py-3.5 border-t border-[#DDE8DF] bg-[#F7FBF8] text-right shrink-0"><button onClick={() => setIsAddModalOpen(false)} className="btn-institutional-primary h-9 px-5 text-xs">{t('common.dismiss')}</button></div>
          </div>
        </div>
      )}
    </AuthedLayout>
  );
}
