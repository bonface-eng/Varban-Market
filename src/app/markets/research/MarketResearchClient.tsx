"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Search } from "lucide-react";

const TICKER_TAPE_SRC = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";

type WidgetProps = {
  title: string;
  script: string;
  options: Record<string, unknown>;
  height?: number;
  className?: string;
};

function TradingViewWidget({ title, script, options, height = 360, className = "" }: WidgetProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const optionsJson = JSON.stringify(options);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    host.replaceChildren();
    const container = document.createElement("div");
    container.className = "tradingview-widget-container";
    container.style.width = "100%";
    container.style.height = "100%";

    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    widget.style.width = "100%";
    widget.style.height = "100%";
    container.appendChild(widget);

    const embed = document.createElement("script");
    embed.type = "text/javascript";
    embed.src = script;
    embed.async = true;
    embed.textContent = optionsJson;
    container.appendChild(embed);
    host.appendChild(container);

    return () => {
      host.replaceChildren();
    };
  }, [script, optionsJson]);

  return (
    <section className={`min-w-0 overflow-hidden border border-[#E7E3E0] bg-white ${className}`}>
      <div className="flex min-h-12 items-center justify-between border-b border-[#EEEEEC] px-4 sm:px-5">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#202020]">{title}</h2>
        <span className="text-[9px] font-semibold uppercase tracking-wider text-[#929292]">TradingView</span>
      </div>
      <div ref={hostRef} aria-label={title} className="w-full" style={{ height }} />
    </section>
  );
}

function normalizeSymbol(raw: string): string | null {
  const value = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!value) return null;
  if (/^[A-Z]{3}\/[A-Z]{3}$/.test(value)) return `FX:${value.replace("/", "")}`;
  if (/^[A-Z]{6}$/.test(value)) return `FX:${value}`;
  if (/^[A-Z0-9._-]+:[A-Z0-9._/-]+$/.test(value)) return value;
  if (/^[A-Z][A-Z0-9.-]{0,9}$/.test(value)) return `NASDAQ:${value}`;
  return null;
}

export default function MarketResearchClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedSymbol = searchParams.get("tvwidgetsymbol") || "NASDAQ:AAPL";
  const symbol = normalizeSymbol(requestedSymbol) || "NASDAQ:AAPL";
  const [search, setSearch] = useState(symbol);

  useEffect(() => setSearch(symbol), [symbol]);

  const selectSymbol = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextSymbol = normalizeSymbol(search);
    if (!nextSymbol) return;
    router.replace(`${pathname}?tvwidgetsymbol=${encodeURIComponent(nextSymbol)}`, { scroll: false });
  };

  const baseOptions = {
    symbol,
    colorTheme: "light",
    isTransparent: true,
    locale: "en",
  };

  const tickerOptions = {
    symbols: [
      { proName: "NASDAQ:AAPL", title: "Apple" },
      { proName: "NASDAQ:MSFT", title: "Microsoft" },
      { proName: "NASDAQ:NVDA", title: "NVIDIA" },
      { proName: "NASDAQ:AMZN", title: "Amazon" },
      { proName: "NASDAQ:GOOGL", title: "Alphabet" },
      { proName: "NYSE:TSLA", title: "Tesla" },
      { proName: "FX:EURUSD", title: "EUR / USD" },
      { proName: "FX:GBPUSD", title: "GBP / USD" },
      { proName: "BINANCE:BTCUSDT", title: "Bitcoin" },
      { proName: "BINANCE:ETHUSDT", title: "Ethereum" },
    ],
    showSymbolLogo: true,
    colorTheme: "light",
    isTransparent: false,
    displayMode: "adaptive",
    locale: "en",
    largeChartUrl: typeof window !== "undefined" ? `${window.location.origin}${pathname}` : "/markets/research",
  };

  const advancedChartOptions = {
    autosize: true,
    ...baseOptions,
    interval: "D",
    timezone: "Etc/UTC",
    style: "1",
    allow_symbol_change: true,
    calendar: false,
    hide_side_toolbar: false,
    support_host: "https://www.tradingview.com",
  };

  const timelineOptions = {
    ...baseOptions,
    feedMode: "symbol",
    displayMode: "regular",
    width: "100%",
    height: "100%",
  };

  return (
    <div className="min-h-screen bg-[#F8F4EF] pb-16 text-[#111111]">
      <div className="border-b border-[#E7E3E0] bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 lg:px-8">
          <div className="mb-3 flex items-center justify-between gap-4">
            <Link href="/markets" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#666666] hover:text-[#F36B0B]">
              <ArrowLeft className="h-3.5 w-3.5" /> Market registry
            </Link>
            <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#929292]">Market intelligence</span>
          </div>
          <TradingViewWidget
            title="Global market ticker"
            script={TICKER_TAPE_SRC}
            options={tickerOptions}
            height={54}
            className="border-0"
          />
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-7 sm:px-6 lg:px-8">
        <header className="flex flex-col justify-between gap-5 border-b border-[#DDDDDA] pb-6 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F36B0B]">Instrument research</p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Market overview</h1>
            <p className="max-w-2xl text-sm leading-6 text-[#666666]">
              Follow price action, company information, financial fundamentals, technical ratings and symbol-specific news in one workspace.
            </p>
          </div>
          <form onSubmit={selectSymbol} className="flex w-full max-w-xl gap-2" role="search">
            <label htmlFor="tv-symbol-search" className="sr-only">TradingView symbol or exchange ticker</label>
            <div className="flex min-w-0 flex-1 items-center border border-[#DCDCD8] bg-white px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 text-[#777777]" />
              <input
                id="tv-symbol-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Enter symbol, e.g. NASDAQ:AAPL or EURUSD"
                className="h-11 min-w-0 w-full border-0 bg-transparent text-sm outline-none focus:ring-0"
                aria-describedby="tv-symbol-help"
              />
            </div>
            <button type="submit" className="min-h-11 bg-[#191719] px-5 text-[10px] font-bold uppercase tracking-[0.15em] text-white transition-colors hover:bg-[#F36B0B]">
              Load symbol
            </button>
          </form>
        </header>

        <p id="tv-symbol-help" className="text-[10px] text-[#777777]">
          Current TradingView symbol: <strong className="font-mono text-[#222222]">{symbol}</strong>. Select a ticker above or enter an exchange-qualified symbol.
        </p>

        <TradingViewWidget
          title="Symbol information"
          script="https://s3.tradingview.com/external-embedding/embed-widget-symbol-info.js"
          options={{ ...baseOptions, width: "100%" }}
          height={132}
        />

        <TradingViewWidget
          title="Advanced price chart"
          script="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js"
          options={advancedChartOptions}
          height={560}
        />

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <TradingViewWidget
            title="Company profile"
            script="https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js"
            options={{ ...baseOptions, width: "100%", height: "100%" }}
            height={390}
          />
          <TradingViewWidget
            title="Fundamental data"
            script="https://s3.tradingview.com/external-embedding/embed-widget-financials.js"
            options={{ ...baseOptions, displayMode: "adaptive", width: "100%", height: "100%" }}
            height={390}
          />
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <TradingViewWidget
            title="Technical analysis"
            script="https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js"
            options={{ ...baseOptions, interval: "1D", width: "100%", height: "100%" }}
            height={430}
          />
          <TradingViewWidget
            title="Symbol news"
            script="https://s3.tradingview.com/external-embedding/embed-widget-timeline.js"
            options={timelineOptions}
            height={430}
          />
        </div>

        <footer className="flex flex-col justify-between gap-3 border-t border-[#DDDDDA] pt-5 text-[10px] leading-5 text-[#777777] sm:flex-row sm:items-center">
          <p>Charts, market data, company information and analysis widgets are supplied by TradingView and may be delayed or unavailable for some instruments.</p>
          <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 font-bold uppercase tracking-wider text-[#555555] hover:text-[#F36B0B]">
            TradingView data <ExternalLink className="h-3 w-3" />
          </a>
        </footer>
      </main>
    </div>
  );
}
