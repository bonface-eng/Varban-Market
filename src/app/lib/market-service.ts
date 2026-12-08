/**
 * @fileOverview Institutional Market Data Abstraction Layer (V2).
 * Unified interface for Multi-Provider Price Aggregation.
 * Strictly adheres to $0 fee strategy using public feeds.
 */

export interface PriceSnapshot {
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  status: 'Open' | 'Closed' | 'Unavailable' | 'Stale';
  timestamp: number;
  provider: string;
  delay: number; // in seconds
}

/** Quote timestamps from providers may be seconds or milliseconds. Normalize to milliseconds. */
export function normalizeQuoteTimestamp(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (Number.isFinite(numeric) && numeric > 0) return Math.floor(numeric < 1e12 ? numeric * 1000 : numeric);
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function isFreshQuote(quote: { price: number; status: string; timestamp: unknown }, maxAgeMs = 120_000, now = Date.now()): boolean {
  const timestamp = normalizeQuoteTimestamp(quote.timestamp);
  const age = now - timestamp;
  // A closed market, missing price, stale quote or future-dated timestamp is
  // never considered an executable/current market quote.
  return String(quote.status || "").toLowerCase() === "open"
    && Number.isFinite(quote.price)
    && quote.price > 0
    && timestamp > 0
    && age >= 0
    && age <= maxAgeMs;
}

export interface HistoricalBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

const PROXY_URL = "/api/market-data";

export function toChartTimestamp(value: string | number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value > 1e12 ? value / 1000 : value);
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : 0;
}

export function normalizeHistoricalInterval(interval: string): string | null {
  const value = String(interval || '').trim();
  const map: Record<string, string> = {
    '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min',
    '1min': '1min', '5min': '5min', '15min': '15min', '30min': '30min',
    '1h': '1h', '1day': '1day', '1D': '1day', '1d': '1day',
    '1week': '1week', '1month': '1month',
  };
  return map[value] || null;
}


/**
 * Normalizes different API responses into the Varban Institutional Format.
 */
export const fetchLivePrice = async (symbol: string): Promise<PriceSnapshot> => {
  try {
    const res = await fetch(`${PROXY_URL}?type=quote&symbol=${encodeURIComponent(symbol)}`, { cache: 'no-store' });
    
    // Always check response.ok and catch JSON parse errors to avoid column 1 error
    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    
    const json = await res.json().catch(() => null);
    if (!json || json.error || !json.data) {
      throw new Error(json?.error || "Data node mismatch");
    }

    return {
      ...json.data,
      provider: json.provider || "Aggregated Feed",
      delay: json.delay || 0
    };
  } catch (error: any) {
    console.warn(`[MarketData] No live provider response for ${symbol}.`, error);
    return {
      price: 0,
      change: 0,
      changePercent: 0,
      open: 0,
      high: 0,
      low: 0,
      volume: 0,
      status: 'Unavailable',
      timestamp: 0,
      provider: "Unavailable",
      delay: 0
    };
  }
};

/**
 * Fetches historical OHLC data bars for charting using Twelve Data or Alpha Vantage.
 */
export const fetchHistoricalData = async (symbol: string, interval: string = "1min"): Promise<HistoricalBar[]> => {
  try {
    const mappedInterval = normalizeHistoricalInterval(interval);
    if (!mappedInterval) { console.warn(`[MarketData] Unsupported historical interval: ${interval}`); return []; }
    const res = await fetch(`${PROXY_URL}?type=time_series&symbol=${symbol}&interval=${mappedInterval}&outputsize=300`);
    
    if (!res.ok) throw new Error("History failed");
    
    const json = await res.json().catch(() => ({}));
    if (json && Array.isArray(json.data)) {
      return json.data;
    }
    
    throw new Error("No data array");
  } catch (e) {
    console.warn(`[MarketData] Historical data unavailable for ${symbol}.`, e);
    return [];
  }
};

/**
 * Normalizes symbols for specific providers.
 */
export function getProviderSymbol(symbol: string, provider: 'binance' | 'twelve' | 'alphavantage'): string {
  const clean = symbol.replace('/', '');
  switch (provider) {
    case 'binance':
      // Map USD to USDT for Binance public feeds
      return clean.replace('USD', 'USDT');
    case 'twelve':
      return symbol.includes('/') ? symbol : `${symbol.substring(0, 3)}/${symbol.substring(3)}`;
    default:
      return clean;
  }
}
