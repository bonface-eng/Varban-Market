export type CanonicalTradeStatus = "Open" | "Pending" | "Closed";

function toMillis(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (value && typeof value === "object") {
    const candidate = value as { toMillis?: () => number; seconds?: number; _seconds?: number };
    try {
      if (typeof candidate.toMillis === "function") {
        const result = candidate.toMillis();
        return Number.isFinite(result) ? result : undefined;
      }
    } catch { /* Fall through to the serialized Timestamp shape. */ }
    const seconds = Number(candidate.seconds ?? candidate._seconds);
    if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  }
  return undefined;
}

export function normalizeTradeStatus(record: Record<string, any>): CanonicalTradeStatus | null {
  const raw = String(record.status ?? record.state ?? record.orderStatus ?? record.tradeStatus ?? "").trim().toLowerCase();
  if (["open", "active", "live", "filled", "executed", "running"].includes(raw)) return "Open";
  if (["pending", "placed", "waiting", "queued", "triggered_pending"].includes(raw)) return "Pending";
  if (["closed", "complete", "completed", "settled", "expired", "cancelled", "canceled", "rejected", "void"].includes(raw)) return "Closed";
  return null;
}

/** Normalizes historical Firestore schemas without writing or mutating source documents. */
export function normalizePositionRecord<T extends Record<string, any>>(record: T): T & {
  status: CanonicalTradeStatus;
  timestamp: number;
  isDemo: boolean;
  openedAt?: number;
  closedAt?: number;
} | null {
  const status = normalizeTradeStatus(record);
  if (!status) return null;
  const timestamp = toMillis(
    record.timestamp ?? record.openedAt ?? record.openTime ?? record.entryTime ??
    record.entryAt ?? record.createdAt ?? record.created_at ?? record.placedAt ?? record.orderTime
  ) ?? 0;
  const openedAt = toMillis(record.openedAt ?? record.openTime ?? record.entryTime ?? record.entryAt ?? record.timestamp);
  const closedAt = toMillis(record.closedAt ?? record.closeTime ?? record.exitTime ?? record.settledAt ?? record.completedAt);
  const mode = String(record.accountMode ?? record.mode ?? "").toUpperCase();
  const isDemo = typeof record.isDemo === "boolean" ? record.isDemo : mode === "DEMO";
  return {
    ...record,
    status,
    timestamp,
    isDemo,
    ...(openedAt !== undefined ? { openedAt } : {}),
    ...(closedAt !== undefined ? { closedAt } : {}),
    ...(record.profit === undefined && record.pnl !== undefined ? { profit: Number(record.pnl) } : {}),
    ...(record.vector === undefined && record.side !== undefined ? { vector: String(record.side) } : {}),
    ...(record.instrument === undefined && record.symbol !== undefined ? { instrument: String(record.symbol) } : {}),
  };
}
