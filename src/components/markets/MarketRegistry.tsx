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
    <div className="space-y-6">
      {errorStatus && (
        <div className="rounded-lg p-3 bg-[#FDF2F3] border border-[#F3D1D4] text-xs font-semibold text-[#DC2626]">
          {errorStatus}
        </div>
      )}

      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-[#DDE8DF] bg-white">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat.id}
              variant={selectedCategory === cat.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(cat.id)}
              className="text-xs px-3.5"
            >
              {cat.label}
            </Button>
          ))}
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none w-4 h-4 text-[#788596]" />
          <input
            type="text"
            placeholder={c(locale, "marketSearchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-sm pl-9 pr-3 py-2 bg-[#F7FBF8] border border-[#DDE8DF] rounded-lg text-[#172B45] placeholder:text-[#788596] focus:outline-none focus:border-[#35B83A]"
          />
        </div>
      </Card>

      <Card className="border-[#DDE8DF] overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F7FBF8]">
              <TableRow>
                <TableHead className="w-12 text-center">{c(locale, "fav")}</TableHead>
                <TableHead className="text-xs font-semibold text-[#788596]">{c(locale, "instrument")}</TableHead>
                <TableHead className="text-xs font-semibold text-[#788596]">{c(locale, "sector")}</TableHead>
                <TableHead className="text-right text-xs font-semibold text-[#788596]">{c(locale, "livePrice")}</TableHead>
                <TableHead className="text-right text-xs font-semibold text-[#788596]">{c(locale, "change24h")}</TableHead>
                <TableHead className="text-center text-xs font-semibold text-[#788596]">{c(locale, "nodeStatus")}</TableHead>
                <TableHead className="text-center text-xs font-semibold text-[#788596]">{c(locale, "execution")}</TableHead>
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
                  <TableRow key={inst.symbol} className="hover:bg-[#F7FBF8] transition-colors group">
                    <TableCell className="text-center">
                      <button 
                        onClick={() => toggleWatchlist(inst)}
                        disabled={!user}
                        className={`transition-all transform active:scale-90 ${!user ? 'opacity-20' : starred ? 'text-[#35B83A]' : 'text-[#DDE8DF] hover:text-[#35B83A]'}`}
                      >
                        <Star className={`w-4 h-4 ${starred ? 'fill-[#35B83A]' : ''}`} />
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-3.5">
                        <MarketIcon symbol={inst.symbol} size="md" />
                        <div className="flex flex-col">
                          <span className="font-mono font-semibold text-xs text-[#172B45]">{inst.symbol}</span>
                          <span className="text-xs text-[#788596]">{inst.name}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[#788596] text-xs font-medium">
                      {inst.category === "Forex" ? c(locale, "forexCategory") : inst.category === "Equities" ? c(locale, "equitiesCategory") : inst.category === "Crypto" ? c(locale, "cryptoCategory") : c(locale, "commoditiesCategory")}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold text-sm text-[#172B45]">
                      {price > 0 && (status === "Open" || status === "Closed") ? formatNumber(price, { minimumFractionDigits: 2, maximumFractionDigits: 5 }) : status === "Unavailable" ? "Feed unavailable" : status === "Loading" ? "Loading…" : status === "Stale" ? "Quote delayed" : "—"}
                    </TableCell>
                    <TableCell className={`text-right font-mono font-semibold text-xs ${isPositive ? "text-[#248F29]" : "text-[#DC2626]"}`}>
                      {status === "Open" && percent !== undefined ? (isPositive ? "+" : "") + formatNumber(percent, { minimumFractionDigits: 2 }) + "%" : isReferenceOnly ? "Reference only" : status === "Closed" ? "Market closed" : status === "Unavailable" ? "No quote" : status === "Loading" ? "Loading…" : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={cn(
                        "text-[11px] font-semibold px-2.5 py-0.5 border rounded-full",
                        status === 'Open' ? "border-[#35B83A]/30 text-[#248F29] bg-[#E7F7E8]" : status === 'Stale' ? "border-[#FDE68A] text-[#B45309] bg-[#FFFBEB]" : "border-[#DDE8DF] text-[#788596] bg-[#F0F8F2]"
                      )}>
                        {isReferenceOnly ? "Reference only" : status}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      {inst.executionEnabled === false ? <span className="text-xs font-medium text-[#788596]">Reference only</span> : <Button asChild size="sm" variant="brand" className="h-8 px-4">
                        <Link href={user || variant === "client" ? `/client/terminal?symbol=${encodeURIComponent(inst.symbol)}` : '/login'}>
                          <span className="text-xs font-semibold">{c(locale, "tradeTerminal")}</span>
                          <Sliders className="ml-1.5 w-3.5 h-3.5" />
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