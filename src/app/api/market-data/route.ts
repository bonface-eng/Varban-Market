import { NextRequest, NextResponse } from 'next/server';
import { parseAlphaFxSeries } from '@/app/lib/market-data-normalizers';
import { normalizeBiquoteBars, normalizeBiquoteQuote, toBiquoteInterval, toBiquoteSymbol } from '@/app/lib/biquote-market-data';
import { logApiEvent, errorMessage } from '@/app/lib/server/api-observability';

const TWELVE_DATA_KEY = process.env.TWELVE_DATA_API_KEY;
const ALPHA_VANTAGE_KEY = process.env.ALPHA_VANTAGE_API_KEY;
const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY;

const INTERVALS: Record<string, string> = {
  '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min',
  '1min': '1min', '5min': '5min', '15min': '15min', '30min': '30min',
  '1h': '60min', '60min': '60min', '1day': '1day', '1d': '1day', '1D': '1day',
  '1week': '1week', '1month': '1month',
};
const BINANCE_INTERVALS: Record<string, string> = {
  '1min': '1m', '5min': '5m', '15min': '15m', '30min': '30m',
  '60min': '1h', '1day': '1d', '1week': '1w', '1month': '1M',
};

function number(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}


export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'time_series';
  const symbol = searchParams.get('symbol');
  const requestedInterval = searchParams.get('interval') || '1min';
  const interval = INTERVALS[requestedInterval];
  
  if (!symbol) return NextResponse.json({ error: 'Symbol required' }, { status: 400 });
  if (type !== 'quote' && !interval) return NextResponse.json({ error: `Unsupported historical interval: ${requestedInterval}` }, { status: 400 });

  // Public display-only market data: Biquote is the primary FX/crypto feed.
  // Binance is the secondary crypto source; neither provider is used for trade execution.
  try {
    const upperSymbol = symbol.trim().toUpperCase();
    const baseSymbol = upperSymbol.split('/')[0];
    const isCrypto = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'ADA', 'DOGE', 'LTC', 'AVAX', 'LINK', 'DOT', 'TRX', 'BCH', 'XLM', 'UNI', 'ETC', 'ATOM', 'NEAR', 'AAVE', 'FIL', 'ICP', 'HBAR', 'ALGO', 'VET', 'SUI', 'TON', 'ARB', 'OP'].includes(baseSymbol);
    const isForex = upperSymbol.includes('/') && !isCrypto;

    if (isForex) {
      const biquote = await fetchBiquoteData(symbol, type, interval || requestedInterval);
      if (biquote) return NextResponse.json(biquote);
    }

    if (isCrypto) {
      // Two independent, unauthenticated public exchange feeds. Binance is primary;
      // Kraken is the independent fallback. Biquote is retained as a last-resort
      // display source only. None of these sources routes or validates orders.
      const binance = await fetchBinanceData(symbol, type, interval || '1min');
      if (binance) return NextResponse.json(binance);
      const kraken = await fetchKrakenData(symbol, type, interval || '1min');
      if (kraken) return NextResponse.json(kraken);
      const biquote = await fetchBiquoteData(symbol, type, interval || requestedInterval);
      if (biquote) return NextResponse.json(biquote);
    }

    if (FINNHUB_API_KEY && type === 'quote') {
      const finnhub = await fetchFinnhubQuote(symbol);
      if (finnhub) return NextResponse.json(finnhub);
    }

    if (TWELVE_DATA_KEY && (symbol.includes('/') || symbol.length >= 4)) {
      const twelve = await fetchTwelveData(symbol, type, interval || '1min');
      if (twelve) return NextResponse.json(twelve);
    }

    if (ALPHA_VANTAGE_KEY) {
      const alpha = await fetchAlphaVantageData(symbol, type, interval || '1day');
      if (alpha && !('error' in alpha)) return NextResponse.json(alpha);
    }
  } catch (providerError) {
    console.warn(`[MarketData] Provider lookup failed for ${symbol}.`, providerError);
    await logApiEvent({ integration: "Market data provider chain", operation: `${type}:${symbol}`, message: errorMessage(providerError), severity: "error", requestPath: "/api/market-data", method: "GET", source: "external", details: { symbol, type, requestedInterval } });
  }

  // Never fabricate live quotes or candles when every upstream source is unavailable.
  await logApiEvent({ integration: "Market data provider chain", operation: `${type}:${symbol}`, message: "All eligible market-data providers returned no usable quote or candle data.", severity: "error", statusCode: 503, requestPath: "/api/market-data", method: "GET", source: "external", details: { symbol, type, requestedInterval, configuredKeys: { twelveData: Boolean(TWELVE_DATA_KEY), finnhub: Boolean(FINNHUB_API_KEY), alphaVantage: Boolean(ALPHA_VANTAGE_KEY) } } });
  return NextResponse.json(
    { error: 'Market data is temporarily unavailable for this instrument.', provider: 'Unavailable' },
    { status: 503 }
  );
}

function finnhubSymbol(symbol: string): string {
  const upper = symbol.trim().toUpperCase();
  if (upper.includes('/')) {
    const [base, quote] = upper.split('/');
    if (['BTC', 'ETH', 'SOL', 'XRP'].includes(base)) return 'BINANCE:' + base + (quote === 'USD' ? 'USDT' : quote);
    if (base === 'XAU') return 'OANDA:XAU_USD';
    if (base === 'WTI') return 'OANDA:WTICO_USD';
    return 'OANDA:' + base + '_' + quote;
  }
  if (upper === 'US30') return 'OANDA:US30_USD';
  if (upper === 'NAS100') return 'OANDA:NAS100_USD';
  return upper;
}

async function fetchFinnhubQuote(symbol: string) {
  try {
    const url = new URL('https://finnhub.io/api/v1/quote');
    url.searchParams.set('symbol', finnhubSymbol(symbol));
    url.searchParams.set('token', FINNHUB_API_KEY!);
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!res.ok) { await logApiEvent({ integration: "Finnhub", operation: `quote:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, keyName: "FINNHUB_API_KEY", keyConfigured: Boolean(FINNHUB_API_KEY), source: "external" }); return null; }
    const d = await res.json();
    const price = number(d.c);
    const timestamp = number(d.t);
    if (!price || price <= 0 || !timestamp || timestamp <= 0) return null;
    return { provider: 'Finnhub', data: {
      price, change: number(d.d) || 0, changePercent: number(d.dp) || 0,
      open: number(d.o) || price, high: number(d.h) || price, low: number(d.l) || price,
      volume: 0, status: 'Open', timestamp: timestamp * 1000,
    } };
  } catch (error) { await logApiEvent({ integration: "Finnhub", operation: `quote:${symbol}`, message: errorMessage(error), keyName: "FINNHUB_API_KEY", keyConfigured: Boolean(FINNHUB_API_KEY), source: "external" }); return null; }
}

async function fetchBiquoteData(symbol: string, type: string, interval: string) {
  try {
    const providerSymbol = toBiquoteSymbol(symbol);
    if (!providerSymbol) return null;

    if (type === 'quote') {
      const res = await fetch(`https://biquote.io/api/${encodeURIComponent(providerSymbol)}`, {
        next: { revalidate: 3 },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) { await logApiEvent({ integration: "Biquote", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, source: "external" }); return null; }
      const payload = await res.json();
      const tick = normalizeBiquoteQuote(payload);
      if (!tick) return null;
      // A stale quote during an otherwise-open session should not mask configured
      // fallback providers. Closed sessions intentionally retain their last quote.
      const quoteAgeSeconds = number(payload?.quoteAgeSeconds);
      const timestampAgeMs = Date.now() - tick.timestamp;
      if (tick.status === "Open" && (payload?.stale === true || (quoteAgeSeconds !== null && quoteAgeSeconds > 120) || timestampAgeMs < 0 || timestampAgeMs > 120_000)) return null;
      return { provider: 'Biquote', data: tick };
    }

    const providerInterval = toBiquoteInterval(interval);
    if (!providerInterval) return null;
    const url = new URL(`https://biquote.io/api/${encodeURIComponent(providerSymbol)}/ohlc`);
    url.searchParams.set('interval', providerInterval);
    url.searchParams.set('limit', '300');
    const res = await fetch(url, { next: { revalidate: 15 }, signal: AbortSignal.timeout(7000) });
    if (!res.ok) { await logApiEvent({ integration: "Biquote", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, source: "external" }); return null; }
    const data = normalizeBiquoteBars(await res.json());
    return data.length ? { provider: 'Biquote', data } : null;
  } catch (error) {
    await logApiEvent({ integration: "Biquote", operation: `${type}:${symbol}`, message: errorMessage(error), source: "external" });
    return null;
  }
}

async function fetchBinanceData(symbol: string, type: string, interval: string) {
  try {
    const cleanSymbol = symbol.replace('/', '').replace('USD', 'USDT');
    if (type === 'quote') {
      const res = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(cleanSymbol)}`, { next: { revalidate: 3 }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) { await logApiEvent({ integration: "Binance Public", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, source: "external" }); return null; }
      const d = await res.json();
      const price = number(d.lastPrice);
      if (!price || price <= 0) return null;
      return { provider: 'Binance Public', data: {
        price, change: number(d.priceChange) || 0, changePercent: number(d.priceChangePercent) || 0,
        open: number(d.openPrice) || 0, high: number(d.highPrice) || 0, low: number(d.lowPrice) || 0,
        volume: number(d.volume) || 0, status: 'Open', timestamp: Number(d.closeTime) || Date.now(),
      } };
    }
    const binanceInterval = BINANCE_INTERVALS[interval];
    if (!binanceInterval) return null;
    const res = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(cleanSymbol)}&interval=${binanceInterval}&limit=300`, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!res.ok) { await logApiEvent({ integration: "Binance Public", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, source: "external" }); return null; }
    const rows = await res.json();
    const data = Array.isArray(rows) ? rows.map((k: any) => ({
      time: Math.floor(Number(k[0]) / 1000), open: Number(k[1]), high: Number(k[2]),
      low: Number(k[3]), close: Number(k[4]), volume: Number(k[5]),
    })).filter((bar: any) => Number.isFinite(bar.time) && [bar.open, bar.high, bar.low, bar.close].every((v: number) => Number.isFinite(v) && v > 0)) : [];
    return data.length ? { provider: 'Binance Public', data } : null;
  } catch (error) { await logApiEvent({ integration: "Binance Public", operation: `${type}:${symbol}`, message: errorMessage(error), source: "external" }); return null; }
}


const KRAKEN_INTERVALS: Record<string, number> = {
  '1min': 1, '5min': 5, '15min': 15, '30min': 30,
  '60min': 60, '1day': 1440, '1week': 10080,
};

function krakenAssetSymbol(value: string): string {
  return value.toUpperCase() === 'BTC' ? 'XBT' : value.toUpperCase();
}

async function resolveKrakenPair(symbol: string): Promise<string | null> {
  const [rawBase, rawQuote] = symbol.toUpperCase().split('/');
  if (!rawBase || !rawQuote) return null;
  const base = krakenAssetSymbol(rawBase);
  const quote = krakenAssetSymbol(rawQuote);
  try {
    const response = await fetch('https://api.kraken.com/0/public/AssetPairs', {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) { await logApiEvent({ integration: "Kraken AssetPairs", operation: `resolve:${symbol}`, message: `Provider returned HTTP ${response.status}.`, statusCode: response.status, source: "external" }); return null; }
    const payload = await response.json();
    const pairs = payload?.result && typeof payload.result === 'object' ? Object.entries(payload.result) : [];
    const match = pairs.find(([, item]: any) => {
      const wsname = String(item?.wsname || '').toUpperCase();
      const altname = String(item?.altname || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return wsname === `${base}/${quote}` || altname === `${base}${quote}`;
    });
    if (!match) return null;
    const details: any = match[1];
    return String(details.altname || match[0]);
  } catch (error) {
    await logApiEvent({ integration: "Kraken AssetPairs", operation: `resolve:${symbol}`, message: errorMessage(error), source: "external" });
    return null;
  }
}

async function fetchKrakenData(symbol: string, type: string, interval: string) {
  try {
    const pair = await resolveKrakenPair(symbol);
    if (!pair) return null;
    const url = new URL(type === 'quote'
      ? 'https://api.kraken.com/0/public/Ticker'
      : 'https://api.kraken.com/0/public/OHLC');
    url.searchParams.set('pair', pair);
    if (type !== 'quote') {
      const krakenInterval = KRAKEN_INTERVALS[interval];
      if (!krakenInterval) return null;
      url.searchParams.set('interval', String(krakenInterval));
    }
    const response = await fetch(url, {
      next: { revalidate: type === 'quote' ? 3 : 15 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) { await logApiEvent({ integration: "Kraken Public", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${response.status}.`, statusCode: response.status, source: "external" }); return null; }
    const payload = await response.json();
    if (Array.isArray(payload?.error) && payload.error.length) return null;
    const result = payload?.result;
    if (!result || typeof result !== 'object') return null;
    const key = Object.keys(result).find((entry) => entry !== 'last');
    if (!key) return null;
    const row = result[key];
    if (type === 'quote') {
      const price = number(row?.c?.[0]);
      const open = number(row?.o);
      if (!price || price <= 0) return null;
      const change = open === null ? 0 : price - open;
      return { provider: 'Kraken Public', data: {
        price, change, changePercent: open ? (change / open) * 100 : 0,
        open: open || price, high: number(row?.h?.[1]) || price,
        low: number(row?.l?.[1]) || price, volume: number(row?.v?.[1]) || 0,
        status: 'Open', timestamp: Date.now(),
      } };
    }
    const bars = Array.isArray(row) ? row.map((bar: any) => ({
      time: Math.floor(Number(bar[0])),
      open: Number(bar[1]), high: Number(bar[2]), low: Number(bar[3]),
      close: Number(bar[4]), volume: Number(bar[6]),
    })).filter((bar: any) => Number.isFinite(bar.time)
      && [bar.open, bar.high, bar.low, bar.close].every((value: number) => Number.isFinite(value) && value > 0)) : [];
    return bars.length ? { provider: 'Kraken Public', data: bars } : null;
  } catch (error) {
    await logApiEvent({ integration: "Kraken Public", operation: `${type}:${symbol}`, message: errorMessage(error), source: "external" });
    return null;
  }
}

async function fetchTwelveData(symbol: string, type: string, interval: string) {
  try {
    const endpoint = type === 'quote' ? 'quote' : 'time_series';
    const url = new URL(`https://api.twelvedata.com/${endpoint}`);
    url.searchParams.set('symbol', symbol);
    url.searchParams.set('apikey', TWELVE_DATA_KEY!);
    if (type !== 'quote') {
      url.searchParams.set('interval', interval);
      url.searchParams.set('order', 'ASC');
      url.searchParams.set('outputsize', '300');
    }
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!res.ok) { await logApiEvent({ integration: "Twelve Data", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, keyName: "TWELVE_DATA_API_KEY", keyConfigured: Boolean(TWELVE_DATA_KEY), source: "external" }); return null; }
    const d = await res.json();
    if (d.status === 'error' || d.code || d.message) return null;
    if (type === 'quote') {
      const price = number(d.price || d.close);
      if (!price || price <= 0) return null;
      return { provider: 'Twelve Data', data: {
        price, change: number(d.change) || 0, changePercent: number(d.percent_change) || 0,
        open: number(d.open) || 0, high: number(d.high) || 0, low: number(d.low) || 0,
        volume: number(d.volume) || 0, status: d.is_market_open === false || d.is_market_open === 'false' ? 'Closed' : 'Open', timestamp: number(d.timestamp) || (d.datetime ? new Date(d.datetime).getTime() : Date.now()),
      } };
    }
    const data = Array.isArray(d.values) ? d.values.map((v: any) => ({
      time: Math.floor(new Date(v.datetime).getTime() / 1000),
      open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close),
      volume: number(v.volume) ?? undefined,
    })).filter((bar: any) => Number.isFinite(bar.time) && [bar.open, bar.high, bar.low, bar.close].every((v: number) => Number.isFinite(v) && v > 0)).sort((a: any, b: any) => a.time - b.time) : [];
    return data.length ? { provider: 'Twelve Data', data } : null;
  } catch (error) { await logApiEvent({ integration: "Twelve Data", operation: `${type}:${symbol}`, message: errorMessage(error), keyName: "TWELVE_DATA_API_KEY", keyConfigured: Boolean(TWELVE_DATA_KEY), source: "external" }); return null; }
}

async function fetchAlphaVantageData(symbol: string, type: string, interval: string) {
  const normalizedSymbol = symbol.toUpperCase().replace(/[^A-Z]/g, "");
  const isGold = normalizedSymbol.startsWith("XAU");
  const isOil = normalizedSymbol.startsWith("WTI");
  const isForexPair = /^[A-Z]{6}$/.test(normalizedSymbol) && !isGold && !isOil;
  if (!isGold && !isOil && !isForexPair) return null;

  try {
    let url: URL;
    if (type === 'quote') {
      if (isGold || isForexPair) {
        const from = isGold ? "XAU" : normalizedSymbol.slice(0, 3);
        const to = isGold ? "USD" : normalizedSymbol.slice(3, 6);
        url = new URL('https://www.alphavantage.co/query');
        url.searchParams.set('function', 'CURRENCY_EXCHANGE_RATE');
        url.searchParams.set('from_currency', from);
        url.searchParams.set('to_currency', to);
      } else {
        url = new URL('https://www.alphavantage.co/query');
        url.searchParams.set('function', 'WTI');
        url.searchParams.set('interval', 'daily');
      }
    } else {
      if (isOil) {
        return { provider: 'Alpha Vantage', error: 'Alpha Vantage WTI returns a single commodity value per date, not OHLC candles. Historical WTI backtesting requires a provider that supplies open, high, low and close.', status: 422 };
      }
      const from = isGold ? "XAU" : normalizedSymbol.slice(0, 3);
      const to = isGold ? "USD" : normalizedSymbol.slice(3, 6);
      url = new URL('https://www.alphavantage.co/query');
      if (interval === '1day') {
        url.searchParams.set('function', 'FX_DAILY');
        url.searchParams.set('from_symbol', from);
        url.searchParams.set('to_symbol', to);
      } else if (interval === '1week') {
        url.searchParams.set('function', 'FX_WEEKLY');
        url.searchParams.set('from_symbol', from);
        url.searchParams.set('to_symbol', to);
      } else if (interval === '1month') {
        url.searchParams.set('function', 'FX_MONTHLY');
        url.searchParams.set('from_symbol', from);
        url.searchParams.set('to_symbol', to);
      } else {
        const avInterval = interval === '60min' ? '60min' : interval;
        if (!['1min', '5min', '15min', '30min', '60min'].includes(avInterval)) {
          return { provider: 'Alpha Vantage', error: `Alpha Vantage does not support the requested XAU interval: ${interval}.`, status: 422 };
        }
        url = new URL('https://www.alphavantage.co/query');
        url.searchParams.set('function', 'FX_INTRADAY');
        url.searchParams.set('from_symbol', from);
        url.searchParams.set('to_symbol', to);
        url.searchParams.set('interval', avInterval);
      }
    }
    url.searchParams.set('apikey', ALPHA_VANTAGE_KEY!);
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!res.ok) { await logApiEvent({ integration: "Alpha Vantage", operation: `${type}:${symbol}`, message: `Provider returned HTTP ${res.status}.`, statusCode: res.status, keyName: "ALPHA_VANTAGE_API_KEY", keyConfigured: Boolean(ALPHA_VANTAGE_KEY), source: "external" }); return null; }
    const d = await res.json();
    if (d.Note || d.Information || d['Error Message']) {
      return { provider: 'Alpha Vantage', error: d.Note || d.Information || d['Error Message'], status: 503 };
    }

    if (type === 'quote') {
      if (isGold || isForexPair) {
        const quote = d['Realtime Currency Exchange Rate'];
        const price = number(quote?.['5. Exchange Rate']);
        if (!price || price <= 0) return null;
        return { provider: 'Alpha Vantage', data: {
          price, change: 0, changePercent: 0, open: price, high: price, low: price, volume: 0,
          status: 'Open', timestamp: quote?.['6. Last Refreshed'] ? new Date(quote['6. Last Refreshed']).getTime() : Date.now(),
        } };
      }
      const rows = Array.isArray(d.data) ? d.data : [];
      const latest = rows.find((row: any) => number(row.value) !== null);
      if (!latest) return null;
      const price = Number(latest.value);
      return { provider: 'Alpha Vantage', data: {
        price, change: 0, changePercent: 0, open: price, high: price, low: price, volume: 0,
        status: 'Open', timestamp: new Date(latest.date).getTime() || Date.now(),
      } };
    }

    const data = parseAlphaFxSeries(d);
    return data.length ? { provider: 'Alpha Vantage', data } : null;
  } catch (error) { await logApiEvent({ integration: "Alpha Vantage", operation: `${type}:${symbol}`, message: errorMessage(error), keyName: "ALPHA_VANTAGE_API_KEY", keyConfigured: Boolean(ALPHA_VANTAGE_KEY), source: "external" }); return null; }
}
