/**
 * Deterministic matching planner for eligible client-to-client orders.
 *
 * This is deliberately a pure planning primitive. It does not persist orders,
 * reserve funds, publish fills, or constitute a production matching venue.
 * Callers must execute the plan under a serializable/atomic order-book lock,
 * revalidate both accounts and limits, and commit ledger + allocations once.
 */
export type BookSide = "BUY" | "SELL";

export type InternalBookOrder = {
  id: string;
  ownerId: string;
  accountId: string;
  symbol: string;
  side: BookSide;
  limitPrice: number;
  remainingQuantity: number;
  createdAt: number;
  status: "OPEN" | "CANCELLED" | "FILLED";
};

export type InternalMatchAllocation = {
  makerOrderId: string;
  takerOrderId: string;
  symbol: string;
  quantity: number;
  price: number;
  makerOwnerId: string;
  takerOwnerId: string;
};

export type InternalMatchPlan =
  | { status: "REJECTED"; reason: "INVALID_ORDER" | "SELF_TRADE_PREVENTED"; allocations: []; remainingQuantity: number }
  | { status: "PLANNED"; allocations: InternalMatchAllocation[]; remainingQuantity: number };

const positive = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

function validOrder(order: InternalBookOrder): boolean {
  return Boolean(
    order && typeof order.id === "string" && order.id.length > 0 &&
    typeof order.ownerId === "string" && order.ownerId.length > 0 &&
    typeof order.accountId === "string" && order.accountId.length > 0 &&
    typeof order.symbol === "string" && order.symbol.length > 0 &&
    (order.side === "BUY" || order.side === "SELL") &&
    positive(order.limitPrice) && positive(order.remainingQuantity) &&
    Number.isFinite(order.createdAt) && order.status === "OPEN"
  );
}

/**
 * Plans matches using price-time priority. A crossing own-account order at the
 * top of the executable book cancels the incoming intent rather than skipping
 * ahead to a worse external order (which would violate disclosed priority).
 * Fills are priced at the resting maker's limit price.
 */
export function planInternalMatches(
  taker: InternalBookOrder,
  restingOrders: InternalBookOrder[],
): InternalMatchPlan {
  if (!validOrder(taker) || !Array.isArray(restingOrders)) {
    return { status: "REJECTED", reason: "INVALID_ORDER", allocations: [], remainingQuantity: 0 };
  }

  const opposite = restingOrders
    .filter(order => validOrder(order) &&
      order.id !== taker.id &&
      order.symbol === taker.symbol &&
      order.side !== taker.side &&
      (taker.side === "BUY" ? order.limitPrice <= taker.limitPrice : order.limitPrice >= taker.limitPrice))
    .sort((a, b) => {
      const priceOrder = taker.side === "BUY"
        ? a.limitPrice - b.limitPrice
        : b.limitPrice - a.limitPrice;
      return priceOrder || a.createdAt - b.createdAt || a.id.localeCompare(b.id);
    });

  let remaining = taker.remainingQuantity;
  const allocations: InternalMatchAllocation[] = [];

  for (const maker of opposite) {
    if (remaining <= 0) break;

    // Account identity, not merely Firebase UID, is the self-trade boundary.
    if (maker.ownerId === taker.ownerId || maker.accountId === taker.accountId) {
      return { status: "REJECTED", reason: "SELF_TRADE_PREVENTED", allocations: [], remainingQuantity: 0 };
    }

    const quantity = Math.min(remaining, maker.remainingQuantity);
    if (!positive(quantity)) continue;
    allocations.push({
      makerOrderId: maker.id,
      takerOrderId: taker.id,
      symbol: taker.symbol,
      quantity,
      price: maker.limitPrice,
      makerOwnerId: maker.ownerId,
      takerOwnerId: taker.ownerId,
    });
    remaining = Math.max(0, remaining - quantity);
  }

  return { status: "PLANNED", allocations, remainingQuantity: remaining };
}
