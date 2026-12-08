import { AVAILABLE_INSTRUMENTS } from "./instruments";

export type AlertCondition = "ABOVE" | "BELOW" | "CROSSES";
export type AlertStatus = "Active" | "Triggered" | "Paused";
export type AlertMarketType = "STANDARD" | "DERIVED";

export interface AlertChannels {
  push: boolean;
  inApp: boolean;
}

export interface PriceAlertRecord {
  id: string;
  uid: string;
  symbol: string;
  instrumentName: string;
  marketType: AlertMarketType;
  condition: AlertCondition;
  targetPrice: number;
  referencePrice: number | null;
  repeat: boolean;
  cooldownSeconds: number;
  status: AlertStatus;
  channels: AlertChannels;
  note: string;
  triggerCount: number;
  lastCheckedPrice: number | null;
  lastTriggeredPrice: number | null;
  lastTriggeredAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface FcmTokenRecord {
  id: string;
  uid: string;
  token: string;
  platform: "web";
  deviceLabel: string;
  userAgent: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
  lastDeliveredAt: number | null;
  lastError: string | null;
}

export interface CreatePriceAlertInput {
  symbol: string;
  instrumentName?: string;
  condition: AlertCondition;
  targetPrice: number;
  referencePrice?: number | null;
  repeat?: boolean;
  cooldownSeconds?: number;
  channels?: Partial<AlertChannels>;
  note?: string;
}

export interface NormalizedPriceAlertInput {
  symbol: string;
  instrumentName: string;
  marketType: AlertMarketType;
  condition: AlertCondition;
  targetPrice: number;
  referencePrice: number | null;
  repeat: boolean;
  cooldownSeconds: number;
  channels: AlertChannels;
  note: string;
}

const SYMBOL_REGEX = /^[A-Za-z0-9/_-]{2,32}$/;

export function inferAlertMarketType(symbol: string): AlertMarketType {
  const upper = String(symbol || "").trim().toUpperCase();
  const known = AVAILABLE_INSTRUMENTS.find((item) => item.symbol.toUpperCase() === upper);
  if (known) {
    return known.category === "Synthetic Indices" ? "DERIVED" : "STANDARD";
  }
  if (/^(V\d+|1HZ\d+V|R_\d+|JD\d+|STPIDX|WLDAUD|WLDEUR|WLDGBP|WLDUSD|WLDXAU)/.test(upper)) {
    return "DERIVED";
  }
  return "STANDARD";
}

export function resolveInstrumentName(symbol: string, fallbackName?: string): string {
  const upper = String(symbol || "").trim().toUpperCase();
  const known = AVAILABLE_INSTRUMENTS.find((item) => item.symbol.toUpperCase() === upper);
  if (known) return known.name;
  const trimmed = String(fallbackName || "").trim();
  return (trimmed || symbol).slice(0, 80);
}

export function validatePriceAlertInput(raw: unknown):
  | { ok: true; value: NormalizedPriceAlertInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid price alert payload." };
  }
  const input = raw as Record<string, unknown>;
  const symbol = typeof input.symbol === "string" ? input.symbol.trim().toUpperCase() : "";
  if (!SYMBOL_REGEX.test(symbol)) {
    return { ok: false, error: "Select a valid tracked instrument symbol." };
  }

  const condition = input.condition;
  if (condition !== "ABOVE" && condition !== "BELOW" && condition !== "CROSSES") {
    return { ok: false, error: "Alert condition must be ABOVE, BELOW, or CROSSES." };
  }

  const targetPrice = typeof input.targetPrice === "number" ? input.targetPrice : Number(input.targetPrice);
  if (!Number.isFinite(targetPrice) || targetPrice <= 0 || targetPrice > 10_000_000) {
    return { ok: false, error: "Target price must be a positive finite number." };
  }

  let referencePrice: number | null = null;
  if (input.referencePrice !== undefined && input.referencePrice !== null && input.referencePrice !== "") {
    const parsedRef = typeof input.referencePrice === "number" ? input.referencePrice : Number(input.referencePrice);
    if (!Number.isFinite(parsedRef) || parsedRef <= 0) {
      return { ok: false, error: "Reference price must be positive when provided." };
    }
    referencePrice = parsedRef;
  }

  const repeat = Boolean(input.repeat);
  const rawCooldown = input.cooldownSeconds === undefined ? (repeat ? 300 : 0) : Number(input.cooldownSeconds);
  const cooldownSeconds = repeat
    ? Math.min(86_400, Math.max(30, Number.isFinite(rawCooldown) ? Math.floor(rawCooldown) : 300))
    : 0;

  const rawChannels = (input.channels && typeof input.channels === "object" && !Array.isArray(input.channels))
    ? (input.channels as Record<string, unknown>)
    : {};
  const channels: AlertChannels = {
    push: rawChannels.push === undefined ? true : Boolean(rawChannels.push),
    inApp: rawChannels.inApp === undefined ? true : Boolean(rawChannels.inApp),
  };
  if (!channels.push && !channels.inApp) {
    return { ok: false, error: "Enable at least one delivery channel (push or in-app)." };
  }

  const note = typeof input.note === "string" ? input.note.trim().slice(0, 160) : "";

  return {
    ok: true,
    value: {
      symbol,
      instrumentName: resolveInstrumentName(symbol, typeof input.instrumentName === "string" ? input.instrumentName : undefined),
      marketType: inferAlertMarketType(symbol),
      condition,
      targetPrice,
      referencePrice,
      repeat,
      cooldownSeconds,
      channels,
      note,
    },
  };
}

export function evaluateAlertTrigger(params: {
  condition: AlertCondition;
  targetPrice: number;
  currentPrice: number;
  previousPrice?: number | null;
  repeat: boolean;
  cooldownSeconds?: number;
  lastTriggeredAt?: number | null;
  status: AlertStatus;
  now?: number;
}): { triggered: boolean; reason: "THRESHOLD_MET" | "COOLDOWN" | "INACTIVE" | "INVALID_PRICE" | "NOT_MET" } {
  if (params.status !== "Active") {
    return { triggered: false, reason: "INACTIVE" };
  }
  if (!Number.isFinite(params.currentPrice) || params.currentPrice <= 0 || !Number.isFinite(params.targetPrice) || params.targetPrice <= 0) {
    return { triggered: false, reason: "INVALID_PRICE" };
  }
  const now = params.now ?? Date.now();
  const cooldownMs = Math.max(0, Number(params.cooldownSeconds || 0)) * 1000;
  if (params.repeat && params.lastTriggeredAt && cooldownMs > 0 && (now - params.lastTriggeredAt) < cooldownMs) {
    return { triggered: false, reason: "COOLDOWN" };
  }

  if (params.condition === "ABOVE") {
    return params.currentPrice >= params.targetPrice
      ? { triggered: true, reason: "THRESHOLD_MET" }
      : { triggered: false, reason: "NOT_MET" };
  }

  if (params.condition === "BELOW") {
    return params.currentPrice <= params.targetPrice
      ? { triggered: true, reason: "THRESHOLD_MET" }
      : { triggered: false, reason: "NOT_MET" };
  }

  // CROSSES: check crossing relative to previous/reference price, or exact hit
  if (params.currentPrice === params.targetPrice) {
    return { triggered: true, reason: "THRESHOLD_MET" };
  }
  const prev = params.previousPrice;
  if (prev !== undefined && prev !== null && Number.isFinite(prev) && prev > 0) {
    const crossedUp = prev < params.targetPrice && params.currentPrice >= params.targetPrice;
    const crossedDown = prev > params.targetPrice && params.currentPrice <= params.targetPrice;
    if (crossedUp || crossedDown) {
      return { triggered: true, reason: "THRESHOLD_MET" };
    }
  }
  return { triggered: false, reason: "NOT_MET" };
}

export function formatAlertPrice(price: number, symbol?: string): string {
  if (!Number.isFinite(price)) return "—";
  const upper = String(symbol || "").toUpperCase();
  const isFxMinor = upper.includes("/") && !upper.includes("JPY") && price < 20;
  const digits = isFxMinor ? 5 : price < 10 ? 4 : 2;
  return price.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function describeAlertCondition(condition: AlertCondition): string {
  if (condition === "ABOVE") return "Rises above";
  if (condition === "BELOW") return "Drops below";
  return "Crosses";
}

export function buildAlertNotificationPayload(
  alert: Pick<PriceAlertRecord, "id" | "symbol" | "instrumentName" | "marketType" | "condition" | "targetPrice" | "note">,
  triggeredPrice: number,
  now = Date.now()
): {
  title: string;
  body: string;
  link: string;
  data: Record<string, string>;
} {
  const formattedTarget = formatAlertPrice(alert.targetPrice, alert.symbol);
  const formattedCurrent = formatAlertPrice(triggeredPrice, alert.symbol);
  const verb = alert.condition === "ABOVE" ? "rose above" : alert.condition === "BELOW" ? "dropped below" : "crossed";
  const title = `Price Alert · ${alert.symbol}`;
  const noteSuffix = alert.note ? ` — ${alert.note}` : "";
  const body = `${alert.instrumentName || alert.symbol} ${verb} ${formattedTarget} (now ${formattedCurrent})${noteSuffix}`;
  const link = alert.marketType === "DERIVED"
    ? `/client/derived-terminal?symbol=${encodeURIComponent(alert.symbol)}`
    : `/client/terminal?symbol=${encodeURIComponent(alert.symbol)}`;

  return {
    title,
    body,
    link,
    data: {
      type: "PRICE_ALERT",
      alertId: alert.id,
      symbol: alert.symbol,
      marketType: alert.marketType,
      condition: alert.condition,
      targetPrice: String(alert.targetPrice),
      triggeredPrice: String(triggeredPrice),
      triggeredAt: String(now),
      link,
    },
  };
}
