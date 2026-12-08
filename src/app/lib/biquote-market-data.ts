export interface NormalizedMarketQuote {
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  status: "Open" | "Closed" | "Unavailable";
  timestamp: number;
}

export interface NormalizedMarketBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

function finitePositive(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function toBiquoteSymbol(symbol: string): string {
  return String(symbol || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function toBiquoteInterval(interval: string): string | null {
  const map: Record<string, string> = {
    "1m": "1m", "1min": "1m",
    "5m": "5m", "5min": "5m",
    "15m": "15m", "15min": "15m",
    "30m": "30m", "30min": "30m",
    "1h": "1h", "60min": "1h",
    "4h": "4h", "1day": "1d", "1d": "1d", "1D": "1d",
  };
  return map[String(interval || "").trim()] || null;
}

export function normalizeBiquoteQuote(payload: any): NormalizedMarketQuote | null {
  if (!payload || typeof payload !== "object") return null;
  const bid = finitePositive(payload.bid);
  const ask = finitePositive(payload.ask);
  const last = finitePositive(payload.last);
  const mid = finitePositive(payload.mid);
  const price = mid ?? last ?? (bid && ask ? (bid + ask) / 2 : bid ?? ask);
  const rawTimestamp = payload.timestamp ?? payload.time;
  const timestamp = typeof rawTimestamp === "number"
    ? (rawTimestamp < 1e12 ? rawTimestamp * 1000 : rawTimestamp)
    : Date.parse(String(rawTimestamp || ""));
  if (!price || !Number.isFinite(timestamp) || timestamp <= 0) return null;
  const dayDiffPercent = Number(payload.dayDiffPercent);
  return {
    price,
    change: 0,
    changePercent: Number.isFinite(dayDiffPercent) ? dayDiffPercent : 0,
    open: finitePositive(payload.open) ?? price,
    high: finitePositive(payload.high) ?? price,
    low: finitePositive(payload.low) ?? price,
    volume: finitePositive(payload.volume) ?? 0,
    status: String(payload.marketState || "").toLowerCase() === "closed" ? "Closed" : "Open",
    timestamp: Math.floor(timestamp),
  };
}

export function normalizeBiquoteBars(payload: any): NormalizedMarketBar[] {
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.bars) ? payload.bars : [];
  return rows.map((bar: any) => {
    const time = typeof bar.openTime === "number"
      ? (bar.openTime > 1e12 ? Math.floor(bar.openTime / 1000) : Math.floor(bar.openTime))
      : Math.floor(Date.parse(String(bar.openTime || "")) / 1000);
    const open = finitePositive(bar.open) ?? Number.NaN;
    const high = finitePositive(bar.high) ?? Number.NaN;
    const low = finitePositive(bar.low) ?? Number.NaN;
    const close = finitePositive(bar.close) ?? Number.NaN;
    return { time, open, high, low, close, volume: finitePositive(bar.volume) ?? finitePositive(bar.tickVolume) ?? 0 };
  }).filter((bar: NormalizedMarketBar) =>
    Number.isFinite(bar.time) && bar.time > 0 &&
    [bar.open, bar.high, bar.low, bar.close].every(value => Number.isFinite(value) && value > 0)
  ).sort((a: NormalizedMarketBar, b: NormalizedMarketBar) => a.time - b.time);
}
