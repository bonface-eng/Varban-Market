'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Loader2 } from "lucide-react";
import { useUser } from "@/firebase";
import { Instrument } from "@/app/lib/instruments";
import { Tick, SyntheticFeedStatus } from "@/app/lib/synthetic/use-synthetic-feed";
import { cn } from "@/app/lib/utils";
import SyntheticChartFallback, { type ContractLine } from "./SyntheticChartFallback";
import { DEFAULT_DERIVED_CHART_APPEARANCE, resolveDerivedChartDesign } from "@/app/lib/derived-chart-appearance";
import type { DerivedChartAppearance } from "@/app/lib/derived-chart-appearance";
import SmartChartErrorBoundary from "./SmartChartErrorBoundary";
import SmartChartLoadError from "./SmartChartLoadError";

interface SyntheticChartProps {
  activeInst: Instrument;
  ticks: Tick[];
  lastTick: Tick | null;
  loading: boolean;
  contractLines?: ContractLine[];
  onSelectMarket?: (inst: Instrument) => void;
  feedStatus?: SyntheticFeedStatus;
  source?: 'SYNTHETIC' | 'DERIV';
  compact?: boolean;
  showRangeSelector?: boolean;
  initialRange?: "50" | "100" | "250" | "all";
  appearance?: DerivedChartAppearance;
}

const TEMPORARILY_USE_LEGACY_DERIVED_CHART = true;

type ChartQuote = {
  Date: string;
  Close: number;
  DT: Date;
  tick?: { epoch: number; quote: number; symbol: string };
  Open?: number;
  High?: number;
  Low?: number;
  ohlc?: { open_time: number; epoch: number; open: number; high: number; low: number; close: number; symbol: string };
};

type Subscriber = {
  callback: (quote: ChartQuote) => void;
  granularity: number;
  lastTick: number;
  bar: { epoch: number; open: number; high: number; low: number; close: number } | null;
};

function ticksToCandles(ticks: Tick[], granularity: number) {
  const bars = new Map<number, { open: number; high: number; low: number; close: number; epoch: number }>();
  for (const tick of ticks) {
    if (!Number.isFinite(tick.time) || !Number.isFinite(tick.price) || tick.price <= 0) continue;
    const epoch = Math.floor(tick.time / 1000 / granularity) * granularity;
    const previous = bars.get(epoch);
    if (!previous) {
      bars.set(epoch, { epoch, open: tick.price, high: tick.price, low: tick.price, close: tick.price });
    } else {
      previous.high = Math.max(previous.high, tick.price);
      previous.low = Math.min(previous.low, tick.price);
      previous.close = tick.price;
    }
  }
  return [...bars.values()].sort((a, b) => a.epoch - b.epoch);
}

export default function SyntheticChart({
  activeInst,
  ticks,
  lastTick,
  loading,
  contractLines = [],
  onSelectMarket,
  showRangeSelector = true,
  initialRange = "100",
  feedStatus = "connecting",
  source = "SYNTHETIC",
  compact = false,
  appearance = DEFAULT_DERIVED_CHART_APPEARANCE,
}: SyntheticChartProps) {
  const activeDesign = resolveDerivedChartDesign(appearance);
  const { user } = useUser();
  const [SmartChartView, setSmartChartView] = useState<React.ComponentType<any> | null>(null);
  const [libraryError, setLibraryError] = useState(false);
  const [libraryErrorMessage, setLibraryErrorMessage] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const subscriptions = useRef(new Map<string, Subscriber>());
  const current = useRef({ activeInst, ticks, lastTick, user, source });
  current.current = { activeInst, ticks, lastTick, user, source };

  useEffect(() => {
    if (TEMPORARILY_USE_LEGACY_DERIVED_CHART) return;
    let mounted = true;
    setLibraryError(false);
    setLibraryErrorMessage("");
    setSmartChartView(null);

    const loadSmartCharts = async () => {
      try {
        const library = await import("@deriv-com/smartcharts-champion");
        if (!mounted) return;
        if (typeof library.setSmartChartsPublicPath !== "function") {
          throw new Error("SmartCharts runtime path setter is missing from the installed package.");
        }
        if (typeof library.SmartChart !== "function") {
          throw new Error("SmartChart component export is missing from the installed package.");
        }
        // SmartCharts downloads additional webpack chunks after the main package
        // loads. The postinstall step publishes those chunks at this exact path.
        library.setSmartChartsPublicPath("/smartcharts/");
        setSmartChartView(() => library.SmartChart as React.ComponentType<any>);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("[Varban Derived SmartCharts] Library failed to load:", error);
        if (mounted) {
          setLibraryErrorMessage(message);
          setLibraryError(true);
        }
      }
    };

    void loadSmartCharts();
    return () => {
      mounted = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    subscriptions.current.clear();
  }, [activeInst.symbol, source]);

  const getQuotes = useCallback(async (request: {
    symbol: string;
    granularity?: number;
    count?: number;
    start?: number;
    end?: number;
  }) => {
    const state = current.current;
    const granularity = Number(request.granularity || 0);
    const count = Math.min(1000, Math.max(1, Number(request.count || 500)));

    if (state.activeInst.symbol !== request.symbol) {
      return granularity > 0
        ? { candles: [] as Array<{ open: number; high: number; low: number; close: number; epoch: number }> }
        : { history: { prices: [] as number[], times: [] as number[] } };
    }

    if (state.source !== "DERIV" || !state.user) {
      const sample = state.ticks.slice(-count);
      if (granularity > 0) return { candles: ticksToCandles(sample, granularity) };
      return {
        history: {
          prices: sample.map(tick => tick.price),
          times: sample.map(tick => Math.floor(tick.time / 1000)),
        },
      };
    }

    const token = await state.user.getIdToken();
    const params = new URLSearchParams({
      symbol: request.symbol,
      count: String(count),
      granularity: String(granularity),
    });
    if (request.start !== undefined) params.set("start", String(request.start));
    if (request.end !== undefined) params.set("end", String(request.end));
    const response = await fetch("/api/derived/chart-history?" + params.toString(), {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.source !== "DERIV" || data.symbol !== request.symbol) {
      throw new Error(data.error || "Deriv chart history is unavailable.");
    }
    if (granularity > 0) return { candles: Array.isArray(data.candles) ? data.candles : [] };
    return {
      history: {
        prices: Array.isArray(data.history?.prices) ? data.history.prices.map(Number) : [],
        times: Array.isArray(data.history?.times) ? data.history.times.map(Number) : [],
      },
    };
  }, []);

  const subscribeQuotes = useCallback((
    request: { symbol: string; granularity?: number },
    callback: (quote: ChartQuote) => void
  ) => {
    const state = current.current;
    if (request.symbol !== state.activeInst.symbol) return () => undefined;
    const granularity = Number(request.granularity || 0);
    const key = request.symbol + ":" + granularity;
    const subscriber: Subscriber = {
      callback,
      granularity,
      lastTick: state.lastTick?.tick ?? Math.max(0, ...state.ticks.map(tick => tick.tick)),
      bar: null,
    };
    subscriptions.current.set(key, subscriber);
    return () => {
      if (subscriptions.current.get(key) === subscriber) subscriptions.current.delete(key);
    };
  }, []);

  const unsubscribeQuotes = useCallback((request?: { symbol?: string; granularity?: number }) => {
    if (!request?.symbol) {
      subscriptions.current.clear();
      return;
    }
    subscriptions.current.delete(request.symbol + ":" + Number(request.granularity || 0));
  }, []);

  useEffect(() => {
    if (!ticks.length) return;
    for (const subscriber of subscriptions.current.values()) {
      const freshTicks = ticks
        .filter(tick => Number.isFinite(tick.tick) && tick.tick > subscriber.lastTick)
        .sort((a, b) => a.tick - b.tick);
      for (const tick of freshTicks) {
        subscriber.lastTick = tick.tick;
        const epoch = Math.floor(tick.time / 1000);
        if (!Number.isFinite(epoch) || epoch <= 0 || !Number.isFinite(tick.price) || tick.price <= 0) continue;

        if (subscriber.granularity === 0) {
          subscriber.callback({
            Date: new Date(epoch * 1000).toISOString(),
            Close: tick.price,
            tick: { epoch, quote: tick.price, symbol: activeInst.symbol },
            DT: new Date(epoch * 1000),
          });
          continue;
        }

        const barEpoch = Math.floor(epoch / subscriber.granularity) * subscriber.granularity;
        if (!subscriber.bar || subscriber.bar.epoch !== barEpoch) {
          subscriber.bar = {
            epoch: barEpoch,
            open: tick.price,
            high: tick.price,
            low: tick.price,
            close: tick.price,
          };
        } else {
          subscriber.bar.high = Math.max(subscriber.bar.high, tick.price);
          subscriber.bar.low = Math.min(subscriber.bar.low, tick.price);
          subscriber.bar.close = tick.price;
        }
        const bar = subscriber.bar;
        subscriber.callback({
          Date: new Date(bar.epoch * 1000).toISOString(),
          Close: bar.close,
          Open: bar.open,
          High: bar.high,
          Low: bar.low,
          ohlc: {
            open_time: bar.epoch,
            epoch: bar.epoch,
            open: bar.open,
            high: bar.high,
            low: bar.low,
            close: bar.close,
            symbol: activeInst.symbol,
          },
          DT: new Date(bar.epoch * 1000),
        });
      }
    }
  }, [ticks, activeInst.symbol]);

  const chartData = useMemo(() => ({
    activeSymbols: [{
      display_name: activeInst.name,
      exchange_is_open: 1,
      is_trading_suspended: 0,
      market: "synthetic_index",
      market_display_name: "Derived",
      pip: 2,
      subgroup: "synthetic_index",
      subgroup_display_name: "Synthetic Indices",
      submarket: "synthetic_index",
      submarket_display_name: "Synthetic Indices",
      symbol: activeInst.symbol,
      symbol_type: "synthetic_index",
    }],
  }), [activeInst.name, activeInst.symbol]);

  const barriers = useMemo(() => contractLines.map(line => ({
    key: line.id,
    high: line.price,
    title: line.label,
    color: line.color || "#D97706",
    shade: "NONE_SINGLE",
    shadeColor: "transparent",
    relative: false,
    isSingleBarrier: true,
    draggable: false,
    lineStyle: "dashed",
    hidePriceLines: false,
    onChange: () => undefined,
  })), [contractLines]);

  const price = lastTick?.price;
  const status = feedStatus === "connected" && !loading
    ? "LIVE"
    : feedStatus === "unavailable"
      ? "UNAVAILABLE"
      : feedStatus === "stale"
        ? "RECONNECTING"
        : "CONNECTING";

  if (TEMPORARILY_USE_LEGACY_DERIVED_CHART) {
    return (
      <SyntheticChartFallback
        activeInst={activeInst}
        ticks={ticks}
        lastTick={lastTick}
        loading={loading}
        contractLines={contractLines}
        onSelectMarket={onSelectMarket}
        feedStatus={feedStatus}
        compact={compact}
        showRangeSelector={showRangeSelector}
        initialRange={initialRange}
      />
    );
  }

  if (libraryError) {
    return (
      <SmartChartLoadError
        theme={activeDesign.theme}
        message={process.env.NODE_ENV !== "production" ? libraryErrorMessage : undefined}
        onRetry={() => setLoadAttempt(attempt => attempt + 1)}
      />
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 w-full flex-col overflow-hidden", activeDesign.shellClass, !compact && "min-h-[300px]")}>
      <div className={cn("flex shrink-0 items-center justify-between gap-3 border-b", activeDesign.theme === "dark" ? "border-[#344454]" : "border-[#E7E3E0]", compact ? "px-2 py-1.5" : "px-4 py-2.5")}>
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-xs font-bold uppercase tracking-wide" style={{ color: activeDesign.accent }}>{activeInst.name}</h2>
              <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide", status === "LIVE" ? "bg-[#EAF7EB] text-[#2D7D34]" : status === "UNAVAILABLE" ? "bg-[#FEF3F2] text-[#B42318]" : "bg-[#FFFAEB] text-[#B54708]")}>{status}</span>
            </div>
            {!compact && <p className="mt-0.5 text-[9px] uppercase tracking-widest text-[#777477]">DERIV SMARTCHARTS · AUTHORITATIVE MARKET FEED</p>}
          </div>
        </div>
        {typeof price === "number" && Number.isFinite(price) && (
          <div className="shrink-0 text-right">
            <p className="font-mono text-sm font-bold tabular-nums" style={{ color: activeDesign.theme === "dark" ? "#F8F4EF" : "#191719" }}>{price.toFixed(2)}</p>
            {!compact && <p className="text-[9px] text-[#777477]">Latest market quote</p>}
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {SmartChartView ? (
          <div className={cn("h-full min-h-0 w-full smartcharts-host", activeDesign.surfaceClass)}>
            <SmartChartErrorBoundary key={loadAttempt + "-" + appearance.designId + "-" + activeDesign.theme + "-" + activeDesign.chartType} fallback={<SmartChartLoadError theme={activeDesign.theme} onRetry={() => setLoadAttempt(attempt => attempt + 1)} />}>
            <SmartChartView
              id={"varban-derived-" + activeInst.symbol + "-" + appearance.designId + "-" + activeDesign.theme + "-" + activeDesign.chartType}
              key={activeInst.symbol + "-" + appearance.designId + "-" + activeDesign.theme + "-" + activeDesign.chartType}
              symbol={activeInst.symbol}
              granularity={60}
              chartType={activeDesign.chartType}
              getQuotes={getQuotes}
              subscribeQuotes={subscribeQuotes}
              unsubscribeQuotes={unsubscribeQuotes}
              chartData={chartData}
              feedCall={{ activeSymbols: false, tradingTimes: false }}
              shouldFetchTradingTimes={false}
              isConnectionOpened={feedStatus === "connected"}
              isMobile={compact}
              barriers={barriers}
              settings={{ theme: activeDesign.theme, lang: "en" }}
              allowedGranularities={[0, 60, 300, 900, 3600]}
              maxTick={500}
              isAnimationEnabled={true}
              isVerticalScrollEnabled={!compact}
              showLastDigitStats={false}
            />
            </SmartChartErrorBoundary>
          </div>
        ) : (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center">
            {loading ? <Loader2 className="h-6 w-6 animate-spin text-[#2D7D34]" /> : <Activity className="h-6 w-6 text-[#777477]" />}
            <p className="text-xs font-semibold text-[#191719]">Loading Deriv SmartCharts</p>
            <p className="max-w-xs text-[10px] text-[#777477]">Connecting the chart to the existing market feed.</p>
          </div>
        )}
      </div>
      {!compact && <div className={cn("flex shrink-0 items-center justify-between border-t px-4 py-1.5 text-[9px]", activeDesign.theme === "dark" ? "border-[#344454] text-[#777477]" : "border-[#F8F4EF] text-[#777477]")}><span>SKYDALE GLOBAL MARKET · DERIVED TERMINAL</span><span>{ticks.length} observed ticks</span></div>}
    </div>
  );
}
