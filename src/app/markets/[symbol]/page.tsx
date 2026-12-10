"use client";

import AppSelect from "@/components/ui/app-select";

/**
 * @fileOverview Institutional Instrument detail Workspace.
 * Updated with a full-width banner hero for visual continuity.
 */

import { useState, use, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { AVAILABLE_INSTRUMENTS } from "@/app/lib/instruments";
import { fetchLivePrice, isFreshQuote, normalizeQuoteTimestamp } from "@/app/lib/market-service";
import { ArrowLeft, Check, ShieldAlert, LogIn, TrendingUp, Sliders } from "lucide-react";
import { TradingViewChart } from "@/components/terminal/TradingViewChart";
import AuthedLayout from "@/components/layout/AdaptiveLayout";
import { useAccountMode } from "@/app/lib/use-account-mode";
import { placeTrade } from "@/app/lib/trades";

const TIMED_PRACTICE_ONLY = "Timed contracts are available on practice accounts only. Use the trading terminal to place live market orders with a stop loss.";
import { useTranslation } from "@/app/lib/i18n-context";
import { MarketIcon } from "@/components/MarketIcon";
import { cn } from "@/app/lib/utils";

export default function MarketDetailPage({ params }: { params: Promise<{ symbol: string }> }) {
  const resolvedParams = use(params);
  const inst = AVAILABLE_INSTRUMENTS.find(i => i.symbol === resolvedParams.symbol);

  if (!inst) {
    notFound();
  }

  const { user, db, mode: accountMode, balance } = useAccountMode();
  const { t } = useTranslation();
  const [direction, setDirection] = useState<"BUY" | "SELL" | null>(null);
  const [stake, setStake] = useState<number>(inst.minStake);
  const [duration, setDuration] = useState<string>(inst.durationOptions[0]);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [tradeResult, setTradeResult] = useState<string | null>(null);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [livePercent, setLivePercent] = useState<number | null>(null);
  const [quoteFresh, setQuoteFresh] = useState(false);
  const [quoteTimestamp, setQuoteTimestamp] = useState(0);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadPrice = async () => {
      try {
        const data = await fetchLivePrice(inst.symbol);
        if (!active) return;
        const fresh = isFreshQuote(data);
        setQuoteFresh(fresh);
        setQuoteTimestamp(fresh ? normalizeQuoteTimestamp(data.timestamp) : 0);
        setLivePrice(fresh ? data.price : null);
        setLivePercent(isFreshQuote(data) ? data.changePercent : null);
      } catch (e) {}
    };
    loadPrice();
    const interval = setInterval(loadPrice, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [inst.symbol]);

  const potentialProfit = (stake * 0.85).toFixed(2);

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!direction) return;
    if (!user) {
      setErrorStatus("Authentication required. Please log in to your account to open trade contracts.");
      return;
    }
    if (accountMode !== "DEMO") {
      setErrorStatus(TIMED_PRACTICE_ONLY);
      return;
    }
    if (!quoteFresh || Date.now() - quoteTimestamp > 30_000 || !livePrice || !Number.isFinite(livePrice) || livePrice <= 0) {
      setErrorStatus("A fresh market quote is required before placing this practice trade.");
      return;
    }
    if (!Number.isFinite(stake) || stake < inst.minStake || stake > inst.maxStake) {
      setErrorStatus(`Enter a stake between ${inst.minStake} and ${inst.maxStake}.`);
      return;
    }
    setErrorStatus(null);
    setIsReviewing(true);
  };

  const handleConfirmTrade = async () => {
    if (!user || !db || !direction || isProcessing) return;
    if (accountMode !== "DEMO") {
      setErrorStatus(TIMED_PRACTICE_ONLY);
      return;
    }
    if (!quoteFresh || !livePrice || !Number.isFinite(livePrice) || livePrice <= 0) {
      setErrorStatus("A fresh market quote is required before placing this practice trade.");
      return;
    }
    if (!Number.isFinite(stake) || stake < inst.minStake || stake > inst.maxStake) {
      setErrorStatus(`Enter a stake between ${inst.minStake} and ${inst.maxStake}.`);
      return;
    }

    setIsProcessing(true);
    setErrorStatus(null);
    const result = await placeTrade(db, user.uid, accountMode, {
      symbol: inst.symbol,
      side: direction,
      mode: "DURATION",
      amount: stake,
      entryPrice: livePrice,
      duration,
    });
    setIsProcessing(false);

    if ("error" in result) {
      setErrorStatus(result.error);
      return;
    }
    setTradeResult(result.id);
    setIsReviewing(false);
  };

  return (
    <div className="bg-[#F8F4EF] min-h-screen text-[#191719] pb-24">
      {/* 1. FULL WIDTH BANNER HERO */}
      <section className="relative h-[300px] md:h-[380px] bg-[#191719] overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <Image
            src={`https://mdb.ad-hoc-news.de/bild/bild-2672536_1200_0.webp`}
            alt={inst.name}
            fill
            className="object-cover opacity-40 grayscale"
            priority
            sizes="100vw"
            data-ai-hint="trading graph"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#F8F4EF] via-transparent to-transparent"></div>
          <div className="absolute inset-0 bg-[#191719]/50"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 w-full text-white">
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <Link href="/markets" className="inline-flex items-center space-x-2 text-xs font-semibold text-white/75 hover:text-white transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Registry</span>
            </Link>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-center space-x-5">
                <MarketIcon symbol={inst.symbol} size="lg" className="border-2 border-white/20" />
                <div>
                  <h1 className="text-3xl md:text-5xl font-bold tracking-tight font-display leading-tight">{inst.name}</h1>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="text-xs font-mono font-semibold bg-[#F36B0B] px-2.5 py-0.5 rounded-md">{inst.symbol}</span>
                    <span className="text-xs font-medium text-white/75">{inst.category}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-10 rounded-xl bg-[#191719]/75 backdrop-blur-md p-5 border border-white/15">
                <div className="text-right">
                  <span className="text-[11px] font-medium text-white/65 block mb-1">Live feed</span>
                  <span className="text-2xl font-mono font-bold">
                    {livePrice !== null ? livePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "---"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-medium text-white/65 block mb-1">24h change</span>
                  <span className={cn("text-lg font-mono font-bold", livePercent !== null && livePercent >= 0 ? "text-[#F36B0B]" : "text-[#F87171]")}>
                    {livePercent !== null ? (livePercent >= 0 ? "+" : "") + livePercent + "%" : "---"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="space-y-6">
          {errorStatus && (
            <div role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] px-4 py-3 text-xs text-[#DC2626] flex justify-between items-center gap-3">
              <span>{errorStatus}</span>
              {!user ? (
                <Link href="/login" className="shrink-0 inline-flex items-center gap-1 underline text-[#191719]">
                  <LogIn className="w-3 h-3" /><span>Log in</span>
                </Link>
              ) : (
                <button type="button" onClick={() => setErrorStatus(null)} className="shrink-0 underline text-[#191719]">Dismiss</button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-xl bg-white border border-[#E7E3E0] p-4">
                <TradingViewChart symbol={inst.symbol} />
              </div>

              <div className="rounded-xl bg-white border border-[#E7E3E0] p-7">
                <h3 className="text-sm font-semibold text-[#191719] border-b border-[#E7E3E0] pb-3.5 mb-5">
                  {t('trading.specs')}
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-xs">
                  <div>
                    <span className="text-[#777477] block text-xs font-medium mb-1">Market domain</span>
                    <span className="font-semibold text-[#191719]">{inst.marketType}</span>
                  </div>
                  <div>
                    <span className="text-[#777477] block text-xs font-medium mb-1">Execution node</span>
                    <span className="font-mono font-semibold text-[#191719]">${inst.minStake} USD min</span>
                  </div>
                  <div>
                    <span className="text-[#777477] block text-xs font-medium mb-1">Settlement</span>
                    <span className="font-semibold text-[#191719]">{inst.settlementMethod}</span>
                  </div>
                  <div>
                    <span className="text-[#777477] block text-xs font-medium mb-1">Availability</span>
                    <span className="font-semibold text-[#D95800]">{t('common.active')}</span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="rounded-xl bg-white border border-[#E7E3E0] p-7 space-y-6">
                <h3 className="text-sm font-semibold text-[#191719] border-b border-[#E7E3E0] pb-3.5">
                  {t('trading.setup')}
                </h3>

                {tradeResult && (
                  <div className="rounded-xl bg-[#F8F4EF] border border-[#F36B0B]/30 p-4 text-xs text-[#D95800] flex flex-col space-y-2">
                    <div className="flex items-center space-x-2 font-semibold">
                      <Check className="w-4 h-4" />
                      <span>{t('trading.orderConfirmed')}</span>
                    </div>
                    <p className="text-[#777477] text-xs font-mono leading-relaxed">{t('trading.confirmedRef')} REF: {tradeResult}</p>
                    <button onClick={() => setTradeResult(null)} className="text-xs font-semibold text-[#191719] text-left underline underline-offset-4">
                      {t('common.dismiss')}
                    </button>
                  </div>
                )}

                <form onSubmit={handleReview} className="space-y-5">
                  <div>
                    <label className="text-xs font-semibold text-[#191719] block mb-2">
                      {t('trading.direction')}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setDirection("BUY")}
                        className={cn(
                          "rounded-lg text-xs font-semibold py-3 border transition-colors",
                          direction === "BUY"
                            ? "bg-[#F36B0B] text-white border-[#F36B0B]"
                            : "bg-white text-[#D95800] border-[#E7E3E0] hover:bg-[#F7FBF8]"
                        )}
                      >
                        BUY
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirection("SELL")}
                        className={cn(
                          "rounded-lg text-xs font-semibold py-3 border transition-colors",
                          direction === "SELL"
                            ? "bg-[#DC2626] text-white border-[#DC2626]"
                            : "bg-white text-[#DC2626] border-[#E7E3E0] hover:bg-[#FDF2F3]"
                        )}
                      >
                        SELL
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#191719] block mb-2">
                      Execution Stake (USD)
                    </label>
                    <input
                      type="number"
                      min={inst.minStake}
                      max={inst.maxStake}
                      value={stake}
                      onChange={(e) => setStake(Number(e.target.value))}
                      className="w-full rounded-lg text-sm font-mono font-semibold px-3.5 py-2.5 bg-[#F7FBF8] border border-[#E7E3E0] outline-none focus:border-[#F36B0B]"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#191719] block mb-2">
                      Contract Duration
                    </label>
                    <AppSelect
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full rounded-lg text-xs font-semibold px-3.5 py-2.5 bg-[#F7FBF8] border border-[#E7E3E0] outline-none focus:border-[#F36B0B] appearance-none"
                    >
                      {inst.durationOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt} Contract
                        </option>
                      ))}
                    </AppSelect>
                  </div>

                  <div className="rounded-xl bg-[#F7FBF8] border border-[#E7E3E0] p-4 space-y-2.5">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-medium text-[#777477]">Potential profit (85%):</span>
                      <span className="font-mono font-bold text-base text-[#D95800]">+${potentialProfit}</span>
                    </div>
                    <div className="flex justify-between items-center border-t border-[#E7EFE8] pt-2.5">
                      <span className="text-xs font-medium text-[#777477]">Total exposure:</span>
                      <span className="font-mono font-bold text-base text-[#DC2626]">${stake}.00</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!direction || isReviewing || accountMode !== "DEMO"}
                    className="w-full btn-institutional-primary py-3"
                  >
                    {!user ? "Log In to Trade" : accountMode !== "DEMO" ? "Practice account only" : direction ? t('trading.review') : "Select Direction"}
                  </button>
                </form>

                {isReviewing && user && (
                  <div className="rounded-xl border border-[#F36B0B]/30 bg-[#F7FBF8] p-5 space-y-4 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center space-x-2 text-[#F36B0B]">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-semibold text-[#191719]">{t('trading.riskPreVerify')}</span>
                    </div>

                    <div className="text-xs space-y-2 text-[#777477]">
                      <div className="flex justify-between border-b border-[#E7EFE8] pb-1.5"><span className="text-[#191719] font-medium">Instrument</span> <span className="font-mono font-semibold">{inst.symbol}</span></div>
                      <div className="flex justify-between border-b border-[#E7EFE8] pb-1.5"><span className="text-[#191719] font-medium">Vector</span> <span className={cn("font-semibold", direction === 'BUY' ? 'text-[#D95800]' : 'text-[#DC2626]')}>{direction}</span></div>
                      <div className="flex justify-between border-b border-[#E7EFE8] pb-1.5"><span className="text-[#191719] font-medium">Stake</span> <span className="font-mono font-semibold">${stake}.00 USD</span></div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={handleConfirmTrade}
                        disabled={isProcessing}
                        className="rounded-lg bg-[#F36B0B] text-white text-xs font-semibold py-2.5 hover:bg-[#D95800] transition-colors"
                      >
                        {isProcessing ? "Executing..." : t('trading.confirm')}
                      </button>
                      <button
                        onClick={() => setIsReviewing(false)}
                        className="rounded-lg bg-white border border-[#E7E3E0] text-[#191719] text-xs font-semibold py-2.5 text-center hover:bg-[#F8F4EF]"
                      >
                        {t('trading.cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
