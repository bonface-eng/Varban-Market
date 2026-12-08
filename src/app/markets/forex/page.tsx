'use client';

import AppSelect from "@/components/ui/app-select";

/**
 * @fileOverview Forex Market Landing Page.
 * Institutional design with live spreads table and technical specifications.
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  ArrowRight, 
  Zap, 
  Clock, 
  ShieldCheck, 
  ChevronDown, 
  Info,
  MousePointer2,
  Lock,
  BarChart2,
  Play,
  Search,
  ExternalLink
} from 'lucide-react';
import AuthedLayout from "@/components/layout/AdaptiveLayout";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/app/lib/utils";
import placeholderImages from "@/app/lib/placeholder-images.json";
import { MarketIcon } from "@/components/MarketIcon";
import TradingViewBase from "@/components/tradingview/TradingViewBase";
import { isFreshQuote } from "@/app/lib/market-service";

const EXECUTABLE_FOREX_SYMBOLS = new Set(["EURUSD", "GBPUSD", "USDJPY"]);
const CRYPTO_ASSETS = [
  { symbol: "BTC/USD", name: "Bitcoin", code: "BTC" },
  { symbol: "ETH/USD", name: "Ethereum", code: "ETH" },
  { symbol: "SOL/USD", name: "Solana", code: "SOL" },
  { symbol: "XRP/USD", name: "XRP", code: "XRP" },
  { symbol: "BNB/USD", name: "BNB", code: "BNB" },
  { symbol: "ADA/USD", name: "Cardano", code: "ADA" },
  { symbol: "DOGE/USD", name: "Dogecoin", code: "DOGE" },
  { symbol: "LTC/USD", name: "Litecoin", code: "LTC" },
];

const FOREX_PAIRS = [
  { symbol: "EURUSD", name: "Euro / US Dollar" },
  { symbol: "GBPUSD", name: "British Pound / US Dollar" },
  { symbol: "USDJPY", name: "US Dollar / Japanese Yen" },
];


type PairGroup = "Major" | "Minor" | "Exotic";
type ForexPair = { symbol: string; base: string; quote: string; group: PairGroup; region: string };
const TRADINGVIEW_FOREX_PAIRS: ForexPair[] = [
  { symbol: "EURUSD", base: "Euro", quote: "US Dollar", group: "Major", region: "Europe" },
  { symbol: "USDJPY", base: "US Dollar", quote: "Japanese Yen", group: "Major", region: "Asia Pacific" },
  { symbol: "GBPUSD", base: "British Pound", quote: "US Dollar", group: "Major", region: "Europe" },
  { symbol: "AUDUSD", base: "Australian Dollar", quote: "US Dollar", group: "Major", region: "Asia Pacific" },
  { symbol: "USDCAD", base: "US Dollar", quote: "Canadian Dollar", group: "Major", region: "Americas" },
  { symbol: "USDCHF", base: "US Dollar", quote: "Swiss Franc", group: "Major", region: "Europe" },
  { symbol: "NZDUSD", base: "New Zealand Dollar", quote: "US Dollar", group: "Major", region: "Asia Pacific" },
  { symbol: "EURGBP", base: "Euro", quote: "British Pound", group: "Minor", region: "Europe" },
  { symbol: "EURJPY", base: "Euro", quote: "Japanese Yen", group: "Minor", region: "Asia Pacific" },
  { symbol: "EURCHF", base: "Euro", quote: "Swiss Franc", group: "Minor", region: "Europe" },
  { symbol: "EURAUD", base: "Euro", quote: "Australian Dollar", group: "Minor", region: "Asia Pacific" },
  { symbol: "EURNZD", base: "Euro", quote: "New Zealand Dollar", group: "Minor", region: "Asia Pacific" },
  { symbol: "EURCAD", base: "Euro", quote: "Canadian Dollar", group: "Minor", region: "Americas" },
  { symbol: "GBPJPY", base: "British Pound", quote: "Japanese Yen", group: "Minor", region: "Asia Pacific" },
  { symbol: "GBPCHF", base: "British Pound", quote: "Swiss Franc", group: "Minor", region: "Europe" },
  { symbol: "GBPAUD", base: "British Pound", quote: "Australian Dollar", group: "Minor", region: "Asia Pacific" },
  { symbol: "GBPNZD", base: "British Pound", quote: "New Zealand Dollar", group: "Minor", region: "Asia Pacific" },
  { symbol: "GBPCAD", base: "British Pound", quote: "Canadian Dollar", group: "Minor", region: "Americas" },
  { symbol: "AUDJPY", base: "Australian Dollar", quote: "Japanese Yen", group: "Minor", region: "Asia Pacific" },
  { symbol: "AUDCHF", base: "Australian Dollar", quote: "Swiss Franc", group: "Minor", region: "Europe" },
  { symbol: "AUDNZD", base: "Australian Dollar", quote: "New Zealand Dollar", group: "Minor", region: "Asia Pacific" },
  { symbol: "AUDCAD", base: "Australian Dollar", quote: "Canadian Dollar", group: "Minor", region: "Americas" },
  { symbol: "NZDJPY", base: "New Zealand Dollar", quote: "Japanese Yen", group: "Minor", region: "Asia Pacific" },
  { symbol: "NZDCHF", base: "New Zealand Dollar", quote: "Swiss Franc", group: "Minor", region: "Europe" },
  { symbol: "NZDCAD", base: "New Zealand Dollar", quote: "Canadian Dollar", group: "Minor", region: "Americas" },
  { symbol: "CADJPY", base: "Canadian Dollar", quote: "Japanese Yen", group: "Minor", region: "Asia Pacific" },
  { symbol: "CADCHF", base: "Canadian Dollar", quote: "Swiss Franc", group: "Minor", region: "Europe" },
  { symbol: "CHFJPY", base: "Swiss Franc", quote: "Japanese Yen", group: "Minor", region: "Asia Pacific" },
  { symbol: "USDBRL", base: "US Dollar", quote: "Brazilian Real", group: "Exotic", region: "Americas" },
  { symbol: "USDCNH", base: "US Dollar", quote: "Offshore Chinese Yuan", group: "Exotic", region: "Asia Pacific" },
  { symbol: "USDCZK", base: "US Dollar", quote: "Czech Koruna", group: "Exotic", region: "Europe" },
  { symbol: "USDDKK", base: "US Dollar", quote: "Danish Krone", group: "Exotic", region: "Europe" },
  { symbol: "USDHKD", base: "US Dollar", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "USDHUF", base: "US Dollar", quote: "Hungarian Forint", group: "Exotic", region: "Europe" },
  { symbol: "USDINR", base: "US Dollar", quote: "Indian Rupee", group: "Exotic", region: "Asia Pacific" },
  { symbol: "USDMXN", base: "US Dollar", quote: "Mexican Peso", group: "Exotic", region: "Americas" },
  { symbol: "USDNOK", base: "US Dollar", quote: "Norwegian Krone", group: "Exotic", region: "Europe" },
  { symbol: "USDTHB", base: "US Dollar", quote: "Thai Baht", group: "Exotic", region: "Asia Pacific" },
  { symbol: "USDTRY", base: "US Dollar", quote: "Turkish Lira", group: "Exotic", region: "Middle East & Africa" },
  { symbol: "USDZAR", base: "US Dollar", quote: "South African Rand", group: "Exotic", region: "Middle East & Africa" },
  { symbol: "EURCZK", base: "Euro", quote: "Czech Koruna", group: "Exotic", region: "Europe" },
  { symbol: "EURDKK", base: "Euro", quote: "Danish Krone", group: "Exotic", region: "Europe" },
  { symbol: "EURHKD", base: "Euro", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "EURHUF", base: "Euro", quote: "Hungarian Forint", group: "Exotic", region: "Europe" },
  { symbol: "EURMXN", base: "Euro", quote: "Mexican Peso", group: "Exotic", region: "Americas" },
  { symbol: "EURNOK", base: "Euro", quote: "Norwegian Krone", group: "Exotic", region: "Europe" },
  { symbol: "EURPLN", base: "Euro", quote: "Polish Zloty", group: "Exotic", region: "Europe" },
  { symbol: "EURRON", base: "Euro", quote: "Romanian Leu", group: "Exotic", region: "Europe" },
  { symbol: "EURRUB", base: "Euro", quote: "Russian Ruble", group: "Exotic", region: "Europe" },
  { symbol: "EURSEK", base: "Euro", quote: "Swedish Krona", group: "Exotic", region: "Europe" },
  { symbol: "EURSGD", base: "Euro", quote: "Singapore Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "EURTRY", base: "Euro", quote: "Turkish Lira", group: "Exotic", region: "Middle East & Africa" },
  { symbol: "EURZAR", base: "Euro", quote: "South African Rand", group: "Exotic", region: "Middle East & Africa" },
  { symbol: "GBPDKK", base: "British Pound", quote: "Danish Krone", group: "Exotic", region: "Europe" },
  { symbol: "GBPHKD", base: "British Pound", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "GBPHUF", base: "British Pound", quote: "Hungarian Forint", group: "Exotic", region: "Europe" },
  { symbol: "GBPNOK", base: "British Pound", quote: "Norwegian Krone", group: "Exotic", region: "Europe" },
  { symbol: "GBPPLN", base: "British Pound", quote: "Polish Zloty", group: "Exotic", region: "Europe" },
  { symbol: "GBPRON", base: "British Pound", quote: "Romanian Leu", group: "Exotic", region: "Europe" },
  { symbol: "GBPSEK", base: "British Pound", quote: "Swedish Krona", group: "Exotic", region: "Europe" },
  { symbol: "GBPSGD", base: "British Pound", quote: "Singapore Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "CHFDKK", base: "Swiss Franc", quote: "Danish Krone", group: "Exotic", region: "Europe" },
  { symbol: "CHFHKD", base: "Swiss Franc", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "CHFHUF", base: "Swiss Franc", quote: "Hungarian Forint", group: "Exotic", region: "Europe" },
  { symbol: "CHFNOK", base: "Swiss Franc", quote: "Norwegian Krone", group: "Exotic", region: "Europe" },
  { symbol: "CHFPLN", base: "Swiss Franc", quote: "Polish Zloty", group: "Exotic", region: "Europe" },
  { symbol: "CHFSEK", base: "Swiss Franc", quote: "Swedish Krona", group: "Exotic", region: "Europe" },
  { symbol: "CHFSGD", base: "Swiss Franc", quote: "Singapore Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "CHFTRY", base: "Swiss Franc", quote: "Turkish Lira", group: "Exotic", region: "Middle East & Africa" },
  { symbol: "CHFZAR", base: "Swiss Franc", quote: "South African Rand", group: "Exotic", region: "Middle East & Africa" },
  { symbol: "AUDHKD", base: "Australian Dollar", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "AUDSGD", base: "Australian Dollar", quote: "Singapore Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "CADHKD", base: "Canadian Dollar", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "CADSGD", base: "Canadian Dollar", quote: "Singapore Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "NZDHKD", base: "New Zealand Dollar", quote: "Hong Kong Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "NZDSGD", base: "New Zealand Dollar", quote: "Singapore Dollar", group: "Exotic", region: "Asia Pacific" },
  { symbol: "HKDJPY", base: "Hong Kong Dollar", quote: "Japanese Yen", group: "Exotic", region: "Asia Pacific" },
  { symbol: "MXNJPY", base: "Mexican Peso", quote: "Japanese Yen", group: "Exotic", region: "Americas" },
  { symbol: "NOKJPY", base: "Norwegian Krone", quote: "Japanese Yen", group: "Exotic", region: "Europe" },
];

export default function ForexMarketPage() {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [pairGroup, setPairGroup] = useState<"All" | PairGroup>("All");
  const [pairSearch, setPairSearch] = useState("");
  const [pairRegion, setPairRegion] = useState("All");
  const [liveQuotes, setLiveQuotes] = useState<Record<string, { price: number; changePercent: number; provider: string; timestamp: number; status: "Open" | "Closed" }>>({});
  const [quotesLoading, setQuotesLoading] = useState(true);
  const [quotesUpdatedAt, setQuotesUpdatedAt] = useState<number | null>(null);
  const quoteSymbols = useMemo(() => [...TRADINGVIEW_FOREX_PAIRS.filter((pair) => pair.group !== "Exotic").map((pair) => `${pair.symbol.slice(0,3)}/${pair.symbol.slice(3)}`), ...CRYPTO_ASSETS.map((asset) => asset.symbol)], []);
  useEffect(() => {
    let active = true;
    const refreshQuotes = async () => {
      const updates: typeof liveQuotes = {};
      const results = await Promise.all(quoteSymbols.map(async (symbol) => {
        try {
          const response = await fetch(`/api/market-data?type=quote&symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" });
          if (!response.ok) return null;
          const payload = await response.json();
          const quote = payload?.data;
          if (!quote || payload.provider === "Institutional Fallback Node" || !Number.isFinite(Number(quote.price)) || Number(quote.price) <= 0) return null;
          const status = String(quote.status || "").toLowerCase() === "closed" ? "Closed" : "Open";
          // Closed FX sessions legitimately return the last known quote. Keep that reference price visible;
          // only accept an Open quote when it passes the normal freshness check.
          if (status === "Open" && !isFreshQuote(quote, 120_000)) return null;
          return [symbol, { price: Number(quote.price), changePercent: status === "Closed" ? 0 : Number(quote.changePercent) || 0, provider: payload.provider || "Market data provider", timestamp: quote.timestamp, status }] as const;
        } catch { return null; }
      }));
      if (!active) return;
      for (const result of results) if (result) updates[result[0]] = result[1];
      if (!active) return;
      setLiveQuotes(updates);
      setQuotesUpdatedAt(Date.now());
      setQuotesLoading(false);
    };
    refreshQuotes();
    const timer = window.setInterval(refreshQuotes, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [quoteSymbols]);
  const visiblePairs = TRADINGVIEW_FOREX_PAIRS.filter((pair) => {
    const groupMatch = pairGroup === "All" || pair.group === pairGroup;
    const regionMatch = pairRegion === "All" || pair.region === pairRegion;
    const q = pairSearch.trim().toLowerCase();
    const searchMatch = !q || pair.symbol.toLowerCase().includes(q) || pair.base.toLowerCase().includes(q) || pair.quote.toLowerCase().includes(q);
    return groupMatch && regionMatch && searchMatch;
  });

  return (
    <AuthedLayout ownHeading title="Forex Markets" subtitle="Global Currency Pair Registry">
      <div className="space-y-0 pb-20">
        
        {/* HERO SECTION */}
        <section className="relative w-full h-[500px] bg-[#0A0A0A] overflow-hidden flex items-center mb-12">
          <div className="absolute inset-0 z-0">
            <Image 
              src={placeholderImages.forex_hero.url}
              alt="Forex Trading"
              fill
              className="object-cover opacity-50"
              priority
              data-ai-hint={placeholderImages.forex_hero.hint}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black via-black/40 to-transparent"></div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 w-full">
            <div className="max-w-3xl space-y-8 animate-in fade-in slide-in-from-left-4 duration-700">
              <h1 className="text-4xl md:text-6xl font-normal text-white tracking-tight leading-[1.1] font-display">
                Online forex trading <br /> for international markets
              </h1>
              <p className="text-sm md:text-lg text-white/80 max-w-xl leading-relaxed font-medium">
                Trade forex with 50% lower spreads than the industry average. Experience why professional traders choose Varban Markets for high-volume execution.
              </p>
              <div className="flex flex-row items-center gap-4 pt-4">
                <Link 
                  href="/register" 
                  className="bg-[#0055FF] hover:bg-[#0044cc] text-white px-10 py-4 text-[10px] font-bold uppercase tracking-[0.2em] transition-all shadow-xl"
                >
                  Register
                </Link>
                <Link 
                  href="/login" 
                  className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-10 py-4 text-[10px] font-bold uppercase tracking-[0.2em] transition-all backdrop-blur-sm"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* VALUE PROPS GRID */}
        <section className="max-w-7xl mx-auto px-6 mb-24">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-10 bg-white border border-[#E4E4E4] space-y-4 shadow-sm hover:border-[#0055FF] transition-all group">
              <BarChart2 className="w-8 h-8 text-[#0055FF]" />
              <h3 className="text-sm font-bold uppercase tracking-widest text-[#0A0A0A]">Tightest Spreads</h3>
              <p className="text-[11px] text-[#6B7280] leading-relaxed uppercase font-bold tracking-tight">
                Trade on 28 major and minor pairs with pricing optimized for institutional liquidity.
              </p>
            </div>
            <div className="p-10 bg-white border border-[#E4E4E4] space-y-4 shadow-sm hover:border-[#0055FF] transition-all group">
              <Zap className="w-8 h-8 text-[#16835B]" />
              <h3 className="text-sm font-bold uppercase tracking-widest text-[#0A0A0A]">Reliable Execution</h3>
              <p className="text-[11px] text-[#6B7280] leading-relaxed uppercase font-bold tracking-tight">
                Deterministic price matching under 45ms across Varban Terminal and mobile nodes.
              </p>
            </div>
            <div className="p-10 bg-white border border-[#E4E4E4] space-y-4 shadow-sm hover:border-[#0055FF] transition-all group">
              <Clock className="w-8 h-8 text-[#0055FF]" />
              <h3 className="text-sm font-bold uppercase tracking-widest text-[#0A0A0A]">Instant Clearing</h3>
              <p className="text-[11px] text-[#6B7280] leading-relaxed uppercase font-bold tracking-tight">
                Withdraw funds instantly even on weekends using secure institutional payment protocols.
              </p>
            </div>
          </div>
        </section>

        {/* SPREADS TABLE SECTION */}
        <section className="max-w-7xl mx-auto px-6 mb-24">
          <div className="mb-12 space-y-2">
            <h2 className="text-3xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">Varban forex instruments</h2>
            <p className="text-xs text-[#6B7280] uppercase font-bold tracking-widest">Instruments currently registered for Varban terminal execution</p>
          </div>

          <Card className="border-[#E4E4E4] overflow-hidden shadow-sm rounded-none">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-[#F7F7F5]">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold uppercase tracking-wider">Symbol</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider">Live reference price</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider">24h change</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="bg-white">
                  {TRADINGVIEW_FOREX_PAIRS.filter((pair) => pair.group !== "Exotic").map((pair) => {
                    const symbol = `${pair.symbol.slice(0,3)}/${pair.symbol.slice(3)}`;
                    const quote = liveQuotes[symbol];
                    return (
                    <TableRow key={pair.symbol} className="hover:bg-[#F7F7F5] transition-colors group">
                      <TableCell>
                        <div className="flex items-center space-x-4">
                          <MarketIcon symbol={symbol} size="md" />
                          <div>
                            <span className="font-mono font-bold text-xs text-[#0A0A0A] block">{symbol}</span>
                            <span className="text-[9px] text-[#6B7280] uppercase font-bold">{pair.base} / {pair.quote}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-[#0A0A0A]"><div>{quote ? quote.price.toFixed(pair.symbol.endsWith("JPY") ? 3 : 5) : "Feed unavailable"}</div>{quote?.status === "Closed" && <div className="mt-1 text-[9px] font-sans font-semibold uppercase tracking-wide text-[#A16207]">Markets closed · last price</div>}</TableCell>
                      <TableCell className={cn("text-right font-mono text-xs font-semibold", quote?.status === "Closed" ? "text-[#98A2B3]" : quote ? quote.changePercent >= 0 ? "text-[#16835B]" : "text-[#C43D3D]" : "text-[#98A2B3]")}>{quote?.status === "Closed" ? "—" : quote ? `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%` : "Provider quote unavailable"}</TableCell>
                      <TableCell className="text-right">
                        {EXECUTABLE_FOREX_SYMBOLS.has(pair.symbol) ? <Link href={`/terminal?symbol=${pair.symbol}`} className="inline-flex items-center px-4 py-1.5 bg-[#0055FF] text-white text-[9px] font-bold uppercase tracking-widest hover:bg-[#0A0A0A] transition-all">Trade</Link> : <span className="text-[9px] text-[#6B7280]">Reference</span>}
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Card>
          <p className="text-[10px] text-[#6B7280] mt-4 leading-relaxed">{quotesLoading ? "Loading provider quotes…" : `Quotes last checked ${quotesUpdatedAt ? new Date(quotesUpdatedAt).toLocaleTimeString() : "—"}.`} Closed markets show the provider’s last available reference price and suppress the ended session’s percentage change. Prices are third-party reference quotes, not Varban executable bid/ask prices.</p>
        </section>


        {/* TRADINGVIEW CURRENCY PAIR DIRECTORY */}
        <section className="max-w-7xl mx-auto px-6 mb-24" id="currency-pairs">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 mb-8">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#0055FF]">TradingView market universe</span>
              <h2 className="text-3xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">Explore currency pairs</h2>
              <p className="text-sm text-[#6B7280] max-w-2xl">Browse a curated reference set of major, minor and exotic pairs. Use the full TradingView screener below for its complete, continuously maintained Forex market universe.</p>
            </div>
            <a href="https://www.tradingview.com/markets/currencies/rates-all/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-[#0055FF] hover:text-[#0A0A0A]">
              View TradingView full pair directory <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="border border-[#E4E4E4] bg-white">
            <div className="p-4 md:p-5 border-b border-[#E4E4E4] space-y-4">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Currency pair category">
                {(["All", "Major", "Minor", "Exotic"] as const).map((group) => (
                  <button key={group} type="button" role="tab" aria-selected={pairGroup === group} onClick={() => setPairGroup(group)}
                    className={cn("min-h-9 px-4 border text-[10px] font-bold uppercase tracking-wider transition-colors", pairGroup === group ? "border-[#0A0A0A] bg-[#0A0A0A] text-white" : "border-[#E4E4E4] bg-white text-[#6B7280] hover:border-[#0A0A0A] hover:text-[#0A0A0A]")}>
                    {group === "All" ? "Curated set" : group === "Minor" ? "Minor & crosses" : group + " pairs"}
                    <span className="ml-2 opacity-70">{group === "All" ? TRADINGVIEW_FOREX_PAIRS.length : TRADINGVIEW_FOREX_PAIRS.filter(p => p.group === group).length}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-3">
                <label className="flex items-center gap-3 border border-[#E4E4E4] px-3 h-11 focus-within:border-[#0055FF]">
                  <Search className="w-4 h-4 text-[#6B7280]" />
                  <input value={pairSearch} onChange={(event) => setPairSearch(event.target.value)} placeholder="Search symbol or currency" aria-label="Search currency pairs" className="w-full outline-none text-sm text-[#0A0A0A] placeholder:text-[#98A2B3]" />
                </label>
                <AppSelect value={pairRegion} onChange={(event) => setPairRegion(event.target.value)} aria-label="Filter by region" className="h-11 border border-[#E4E4E4] bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-[#0055FF]">
                  <option value="All">All regions</option>
                  <option value="Americas">Americas</option>
                  <option value="Europe">Europe</option>
                  <option value="Asia Pacific">Asia Pacific</option>
                  <option value="Middle East & Africa">Middle East & Africa</option>
                </AppSelect>
              </div>
            </div>
            <div className="flex items-center justify-between px-4 md:px-5 py-3 bg-[#F7F7F5] border-b border-[#E4E4E4]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">Currency instrument</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">{visiblePairs.length} pairs</span>
            </div>
            {visiblePairs.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
                {visiblePairs.map((pair) => {
                  const canTrade = EXECUTABLE_FOREX_SYMBOLS.has(pair.symbol);
                  return (
                    <div key={pair.symbol} className="min-w-0 flex items-center justify-between gap-3 px-4 md:px-5 py-4 border-b border-r border-[#E4E4E4] hover:bg-[#F7F7F5] transition-colors">
                      <div className="min-w-0">
                        <div className="font-mono text-sm font-bold tracking-wide text-[#0A0A0A]">{pair.symbol.slice(0,3)}/{pair.symbol.slice(3)}</div>
                        <div className="mt-1 text-[10px] text-[#6B7280] truncate">{pair.base} / {pair.quote}</div>
                        <div className="mt-1 text-[9px] uppercase tracking-wider text-[#98A2B3]">{pair.group} · {pair.region}</div>
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1.5">
                        {canTrade ? (
                          <Link href={"/terminal?symbol=" + pair.symbol} className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-white hover:bg-[#141414]">
                            Trade <ArrowRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-[9px] font-semibold uppercase tracking-wide text-[#6B7280]">Chart reference</span>
                        )}
                        <a href={"https://www.tradingview.com/symbols/" + pair.symbol + "/"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[9px] font-semibold text-[#0055FF] hover:text-[#0A0A0A]">
                          TradingView <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-6 py-14 text-center text-sm text-[#6B7280]">No currency pairs match your filters.</div>
            )}
            <div className="px-4 md:px-5 py-4 bg-[#F7F7F5] text-[10px] leading-relaxed text-[#6B7280]">
              Reference directory only. A listed pair is not necessarily enabled for Varban execution. The Trade action is shown only for pairs currently present in the Varban Forex instrument registry. TradingView symbols, feeds and regional coverage may vary by provider.
            </div>
          </div>
        </section>


        <section className="max-w-7xl mx-auto px-6 mb-24" id="crypto-markets">
          <div className="mb-8 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#0055FF]">Digital asset markets</span>
            <h2 className="text-3xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">Cryptocurrency markets</h2>
            <p className="max-w-3xl text-sm text-[#6B7280]">Browse major digital assets with provider-sourced reference prices. Prices are shown only when the quote is fresh; availability here does not imply Varban execution is enabled.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border-l border-t border-[#E4E4E4] bg-white">
            {CRYPTO_ASSETS.map((asset) => {
              const quote = liveQuotes[asset.symbol];
              return <div key={asset.symbol} className="flex items-center justify-between gap-3 p-5 border-r border-b border-[#E4E4E4]">
                <div className="flex items-center gap-3 min-w-0">
                  <MarketIcon symbol={asset.symbol} size="lg" />
                  <div className="min-w-0"><div className="text-sm font-bold text-[#0A0A0A]">{asset.name}</div><div className="text-[10px] text-[#6B7280] font-mono">{asset.code}/USD</div></div>
                </div>
                <div className="text-right shrink-0"><div className="font-mono text-xs font-semibold text-[#0A0A0A]">{quote ? quote.price.toLocaleString(undefined, { maximumFractionDigits: quote.price < 1 ? 6 : 2 }) : "—"}</div><div className={cn("mt-1 text-[10px] font-semibold", quote?.status === "Closed" ? "text-[#A16207]" : quote ? quote.changePercent >= 0 ? "text-[#16835B]" : "text-[#C43D3D]" : "text-[#98A2B3]")}>{quote?.status === "Closed" ? "Markets closed" : quote ? `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%` : "Quote unavailable"}</div></div>
              </div>;
            })}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 mb-24" id="tradingview-forex-screener">
          <div className="mb-8 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#0055FF]">Live third-party market directory</span>
            <h2 className="text-3xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">Full TradingView Forex screener</h2>
            <p className="max-w-3xl text-sm text-[#6B7280]">This official TradingView screener provides the broader Forex market list and lets you sort and inspect available currency instruments. Quotes and symbols are supplied by TradingView and its data providers, not by Varban's execution venue.</p>
          </div>
          <div className="h-[680px] min-h-[560px] overflow-hidden border border-[#E4E4E4] bg-white">
            <TradingViewBase widgetName="screener" className="h-full w-full" config={{
              market: "forex",
              defaultColumn: "overview",
              defaultScreen: "general",
              showToolbar: true,
              colorTheme: "light",
              isTransparent: false,
              locale: "en",
              width: "100%",
              height: "100%"
            }} />
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-[#6B7280]">TradingView widget data availability may differ by instrument, source and region. Displaying a symbol here does not make it executable through Varban.</p>
        </section>

        {/* MARKET CONDITIONS SECTION */}
        <section className="bg-white border-y border-[#E4E4E4] py-24 mb-24">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-20">
            <div className="space-y-12">
              <div className="space-y-4">
                <h3 className="text-xl font-bold uppercase tracking-tight text-[#0A0A0A]">Forex market conditions</h3>
                <p className="text-sm text-[#6B7280] leading-relaxed">
                  The forex market is the world's largest financial marketplace, with over 5.5 trillion USD traded daily. Join a trusted international platform and experience 50% lower spreads across all majors.
                </p>
              </div>
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#0055FF]">Trading Hours</h4>
                <p className="text-xs text-[#6B7280] leading-relaxed font-medium uppercase">
                  Forex market trading hours are from Sunday 21:05 GMT to Friday 20:59 GMT. Synthetic indices remain active 24/7/365.
                </p>
              </div>
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#0055FF]">Dynamic Margins</h4>
                <p className="text-xs text-[#6B7280] leading-relaxed font-medium uppercase">
                  Leverage impacts margin requirements. Adjusting leverage will alter the margin needed. As market conditions shift, so do margin requirements.
                </p>
              </div>
            </div>

            <div className="bg-[#F7F7F5] p-12 border border-[#E4E4E4] space-y-8">
              <h3 className="text-xl font-bold uppercase tracking-tight text-[#0A0A0A]">Why choose Varban?</h3>
              <div className="space-y-8">
                <div className="flex gap-4">
                  <ShieldCheck className="w-6 h-6 text-[#0055FF] shrink-0" />
                  <div>
                    <h5 className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">Fund Security</h5>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed uppercase font-bold">Negative Balance Protection and segregated client accounts in Tier-1 banks.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <MousePointer2 className="w-6 h-6 text-[#16835B] shrink-0" />
                  <div>
                    <h5 className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">Stable Spreads</h5>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed uppercase font-bold">Trade the forex CFD market with the most stable spreads on EURUSD, GBPUSD, and USDJPY.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <Zap className="w-6 h-6 text-[#0055FF] shrink-0" />
                  <div>
                    <h5 className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">Fast Execution</h5>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed uppercase font-bold">Execution speeds under 45ms across all available trading terminal nodes.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* EDUCATIONAL SECTION */}
        <section className="max-w-7xl mx-auto px-6 mb-24">
          <div className="text-center mb-16 space-y-2">
            <h2 className="text-3xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">Master the art of FX trading</h2>
            <p className="text-xs text-[#6B7280] uppercase tracking-[0.2em] font-bold">Curated Intelligence for Professional Growth</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: "Forex trading: How it works and how to start", image: "/assets/forex.jpg" },
              { title: "Leverage in forex — how to use it wisely", image: "/assets/mt5.jpg" },
              { title: "Understanding spreads — a look at fees", image: "/assets/platform.jpg" },
              { title: "Forex signals: Can they be trusted?", image: "/assets/pro.jpg" }
            ].map((guide, idx) => (
              <Link key={guide.title} href="/help" className="group block bg-white border border-[#E4E4E4] p-2 hover:shadow-xl transition-all">
                <div className="aspect-[4/3] bg-[#F7F7F5] overflow-hidden mb-4 relative">
                  <Image
                    src={guide.image}
                    alt={guide.title}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/5 group-hover:bg-black/0 transition-colors"></div>
                </div>
                <div className="p-3">
                  <h4 className="text-xs font-bold text-[#0A0A0A] leading-relaxed group-hover:text-[#0055FF] transition-colors uppercase tracking-tight">{guide.title}</h4>
                  <div className="mt-4 flex items-center text-[9px] font-bold text-[#6B7280] uppercase tracking-widest border-t border-[#F7F7F5] pt-3">
                    Read Guide <ArrowRight className="ml-1 w-3 h-3 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA BANNER */}
        <section className="max-w-7xl mx-auto px-6">
          <div className="bg-[#0055FF] text-white p-12 md:p-20 flex flex-col md:flex-row justify-between items-center gap-12 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32"></div>
            <div className="space-y-6 text-center md:text-left relative z-10">
              <h2 className="text-3xl md:text-5xl font-bold uppercase tracking-tight leading-tight">Start trading <br /> with Varban.</h2>
              <p className="text-xs md:text-sm text-white/80 leading-relaxed max-w-md uppercase tracking-widest font-bold">
                Join thousands of professional traders using our ultra-low latency infrastructure and raw spreads.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full md:w-auto">
              <Link href="/register" className="bg-white text-[#0055FF] px-12 py-5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#0A0A0A] hover:text-white transition-all text-center">Open Account</Link>
              <Link href="/login" className="bg-[#0A0A0A]/20 backdrop-blur-md border border-white/20 text-white px-12 py-5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-white/10 transition-all text-center">Sign in</Link>
            </div>
          </div>
        </section>

      </div>
    </AuthedLayout>
  );
}
