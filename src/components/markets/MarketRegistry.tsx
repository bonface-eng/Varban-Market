"use client";

/**
 * @fileOverview Shared Market Registry (live instrument table).
 * Rendered by the public /markets page (variant="public") and by the
 * authenticated workspace at /client/markets (variant="client").
 */

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Search, Sliders, Star } from "lucide-react";
import { AVAILABLE_INSTRUMENTS } from "@/app/lib/instruments";
import { fetchLivePrice, isFreshQuote } from "@/app/lib/market-service";
import { watchlistDocId } from "@/app/lib/watchlist";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUser, useFirestore, useCollection } from "@/firebase";
import { doc, setDoc, deleteDoc, collection } from "firebase/firestore";
import { useTranslation } from "@/app/lib/i18n-context";
import { MarketIcon } from "@/components/MarketIcon";
import { cn } from "@/app/lib/utils";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function MarketRegistry({ variant }: { variant: "public" | "client" }) {
  const { user } = useUser();
  const db = useFirestore();
  const { t, formatNumber, locale } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("" );
  const [marketPrices, setMarketPrices] = useState<Record<string, { price: number; percent: number; status: string }>>({});
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  // Watchlist synchronization logic
  const watchlistQuery = useMemo(() => {
    if (!db || !user) return null;
    return collection(db, `users/${user.uid}/watchlist`);
  }, [db, user]);
  
  const { data: watchlist } = useCollection<any>(watchlistQuery);

  const isInWatchlist = (symbol: string) => {
    return watchlist?.some(item => item.symbol === symbol);
  };

  const toggleWatchlist = (inst: any) => {
    if (!user || !db) return;
    const docRef = doc(db, `users/${user.uid}/watchlist`, watchlistDocId(inst.symbol));
    if (isInWatchlist(inst.symbol)) {
      deleteDoc(docRef).catch(() => {});
    } else {
      setDoc(docRef, { 
        symbol: inst.symbol, 
        name: inst.name,
        category: inst.category,
        timestamp: new Date().toISOString() 
      }).catch(() => {});
    }
  };

  useEffect(() => {
    let active = true;
    const updatePrices = async () => {
      try {
        const updates: Record<string, { price: number; percent: number; status: string }> = {};
        // Show reference quotes for the first 28 major/minor FX pairs as well as
        // executable instruments. Exotic pairs remain out of this high-frequency list.
        const forexReferencePairs = AVAILABLE_INSTRUMENTS
          .filter((inst) => inst.category === "Forex")
          .slice(0, 28);
        const symbolsToQuote = Array.from(new Map(
          [...AVAILABLE_INSTRUMENTS.filter((inst) => inst.executionEnabled !== false), ...forexReferencePairs]
            .map((inst) => [inst.symbol, inst])
        ).values());

        // Bound concurrency so a long market list does not burst dozens of requests
        // at once against the upstream market-data providers.
        for (let index = 0; index < symbolsToQuote.length; index += 6) {
          const batch = symbolsToQuote.slice(index, index + 6);
          const results = await Promise.all(batch.map(async (inst) => {
            try {
              const data = await fetchLivePrice(inst.symbol);
              const fresh = isFreshQuote(data);
              const closedWithPrice = data.status === "Closed" && Number.isFinite(data.price) && data.price > 0;
              return [inst.symbol, {
                price: fresh || closedWithPrice ? data.price : 0,
                percent: fresh ? data.changePercent : 0,
                status: fresh ? "Open" : closedWithPrice ? "Closed" : data.status === "Open" ? "Stale" : "Unavailable"
              }] as const;
            } catch {
              return [inst.symbol, { price: 0, percent: 0, status: "Unavailable" }] as const;
            }
          }));
          for (const [symbol, quote] of results) updates[symbol] = quote;
          if (!active) return;
        }
        if (!active) return;
        setMarketPrices(updates);
        setErrorStatus(null);
      } catch (err) {
        if (!active) return;
        setErrorStatus(c(locale, "marketDataUnavailable"));
      }
    };

    updatePrices();
    const interval = setInterval(updatePrices, 60_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [locale]);

  const categories = [
    { id: "All", label: c(locale, "allCategories") },
    { id: "Forex", label: c(locale, "forexCategory") },
    { id: "Equities", label: c(locale, "equitiesCategory") },
    { id: "Crypto", label: c(locale, "cryptoCategory") },
    { id: "Commodities", label: c(locale, "commoditiesCategory") },
  ];

  const filteredInstruments = AVAILABLE_INSTRUMENTS.filter((inst) => {
    const matchesCategory = selectedCategory === "All" || inst.category === selectedCategory;
    const matchesSearch = inst.symbol.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          inst.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <>
    <div className="space-y-8">
      {errorStatus && (
        <div className="p-3 bg-[#FCF1F1] border border-[#C43D3D] text-[10px] uppercase font-bold text-[#C43D3D]">
          {errorStatus}
        </div>
      )}

      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-[#E4E4E4] bg-white shadow-sm">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat.id}
              variant={selectedCategory === cat.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(cat.id)}
              className="text-[9px] px-4"
            >
              {cat.label}
            </Button>
          ))}
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="absolute inset-y-0 left-3 flex items-center pointer-events-none w-3.5 h-3.5 text-[#6B7280]" />
          <input
            type="text"
            placeholder={c(locale, "marketSearchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2.5 bg-[#F7F7F5] border border-[#E4E4E4] rounded-xl focus:outline-none focus:border-[#0A0A0A]"
          />
        </div>
      </Card>

      <Card className="border-[#E4E4E4] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F7F7F5]">
              <TableRow>
                <TableHead className="w-12 text-center">{c(locale, "fav")}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider">{c(locale, "instrument")}</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider">{c(locale, "sector")}</TableHead>
                <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider">{c(locale, "livePrice")}</TableHead>
                <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider">{c(locale, "change24h")}</TableHead>
                <TableHead className="text-center text-[10px] font-bold uppercase tracking-wider">{c(locale, "nodeStatus")}</TableHead>
                <TableHead className="text-center text-[10px] font-bold uppercase tracking-wider">{c(locale, "execution")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="bg-white">
              {filteredInstruments.map((inst) => {
                const live = marketPrices[inst.symbol];
                const price = live?.price;
                const percent = live?.percent;
                const status = live ? live.status : "Loading";
                const isReferenceOnly = inst.executionEnabled === false;
                const isPositive = percent !== undefined ? percent >= 0 : true;
                const starred = isInWatchlist(inst.symbol);

                return (
                  <TableRow key={inst.symbol} className="hover:bg-[#F7F7F5] transition-colors group">
                    <TableCell className="text-center">
                      <button 
                        onClick={() => toggleWatchlist(inst)}
                        disabled={!user}
                        className={`transition-all transform active:scale-90 ${!user ? 'opacity-20' : starred ? 'text-[#0055FF]' : 'text-[#E4E4E4] hover:text-[#0055FF]'}`}
                      >
                        <Star className={`w-4 h-4 ${starred ? 'fill-[#0055FF]' : ''}`} />
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-4">
                        <MarketIcon symbol={inst.symbol} size="md" />
                        <div className="flex flex-col">
                          <span className="font-mono font-bold text-xs text-[#0A0A0A]">{inst.symbol}</span>
                          <span className="text-[9px] text-[#6B7280] uppercase tracking-tighter font-bold">{inst.name}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[#6B7280] text-[9px] font-bold uppercase tracking-[0.1em]">
                      {inst.category === "Forex" ? c(locale, "forexCategory") : inst.category === "Equities" ? c(locale, "equitiesCategory") : inst.category === "Crypto" ? c(locale, "cryptoCategory") : c(locale, "commoditiesCategory")}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-sm text-[#0A0A0A]">
                      {price > 0 && (status === "Open" || status === "Closed") ? formatNumber(price, { minimumFractionDigits: 2, maximumFractionDigits: 5 }) : status === "Unavailable" ? "Feed unavailable" : status === "Loading" ? "Loading…" : status === "Stale" ? "Quote delayed" : "—"}
                    </TableCell>
                    <TableCell className={`text-right font-mono font-bold text-xs ${isPositive ? "text-[#16835B]" : "text-[#C43D3D]"}`}>
                      {status === "Open" && percent !== undefined ? (isPositive ? "+" : "") + formatNumber(percent, { minimumFractionDigits: 2 }) + "%" : isReferenceOnly ? "Reference only" : status === "Closed" ? "Market closed" : status === "Unavailable" ? "No quote" : status === "Loading" ? "Loading…" : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={cn(
                        "text-[8px] font-bold uppercase px-2 py-0.5 border rounded-lg",
                        status === 'Open' ? "border-[#16835B] text-[#16835B] bg-[#16835B]/5" : status === 'Stale' ? "border-[#B54708] text-[#B54708] bg-[#FFFAEB]" : "border-[#6B7280] text-[#6B7280] bg-[#F7F7F5]"
                      )}>
                        {isReferenceOnly ? "Reference only" : status}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      {inst.executionEnabled === false ? <span className="text-[9px] font-bold uppercase tracking-wider text-[#6B7280]">Reference only</span> : <Button asChild size="sm" variant="brand" className="h-8 px-5">
                        <Link href={user || variant === "client" ? `/client/terminal?symbol=${encodeURIComponent(inst.symbol)}` : '/login'}>
                          <span className="text-[9px] font-bold uppercase tracking-widest">{c(locale, "tradeTerminal")}</span>
                          <Sliders className="ml-2 w-3 h-3" />
                        </Link>
                      </Button>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
    </>
  );
}