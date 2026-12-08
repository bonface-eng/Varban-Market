import "server-only";

const DERIV_PUBLIC_WS = "wss://api.derivws.com/trading/v1/options/ws/public";
let requestSequence = 0;

export type DerivTickHistory = {
  prices: string[];
  times: number[];
};

export type DerivActiveSymbol = {
  symbol: string;
  display_name?: string;
  underlying_symbol: string;
  underlying_symbol_name?: string;
  underlying_symbol_type?: string;
  market?: string;
  subgroup?: string;
  submarket?: string;
  pip_size?: number;
  exchange_is_open?: number;
  is_trading_suspended?: number;
};

export type DerivContractDefinition = {
  contract_type: string;
  contract_category?: string;
  contract_display?: string;
  contract_category_display?: string;
  barrier_category?: string;
  barriers?: string[];
  min_contract_duration?: string;
  max_contract_duration?: string;
  start_type?: string;
  expiry_type?: string;
  growth_rate?: number;
  multiplier?: number;
};

type DerivEnvelope<T> = {
  msg_type?: string;
  req_id?: number;
  error?: { code?: string; message?: string };
  active_symbols?: T;
  contracts_for?: T;
  history?: DerivTickHistory;
  candles?: Array<{ open: string | number; high: string | number; low: string | number; close: string | number; epoch: number }>;
  proposal?: T;
};

function requestId() {
  requestSequence = (requestSequence + 1) % 1_000_000;
  return Date.now() % 1_000_000_000 + requestSequence;
}

/** One-shot public Deriv WebSocket request. No customer token is sent or stored. */
export function derivPublicRequest<T>(payload: Record<string, unknown>, timeoutMs = 12_000): Promise<DerivEnvelope<T>> {
  return new Promise((resolve, reject) => {
    if (typeof WebSocket === "undefined") {
      reject(new Error("DERIV_WEBSOCKET_UNAVAILABLE"));
      return;
    }

    const reqId = requestId();
    let settled = false;
    let socket: WebSocket | null = null;
    const finish = (error?: Error, value?: DerivEnvelope<T>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket?.close(); } catch { /* already closed */ }
      if (error) reject(error);
      else resolve(value as DerivEnvelope<T>);
    };
    const timer = setTimeout(() => finish(new Error("DERIV_REQUEST_TIMEOUT")), timeoutMs);

    try {
      socket = new WebSocket(DERIV_PUBLIC_WS);
    } catch {
      finish(new Error("DERIV_CONNECTION_FAILED"));
      return;
    }

    socket.addEventListener("open", () => {
      try {
        socket.send(JSON.stringify({ ...payload, req_id: reqId }));
      } catch {
        finish(new Error("DERIV_SEND_FAILED"));
      }
    });
    socket.addEventListener("message", event => {
      let message: DerivEnvelope<T>;
      try { message = JSON.parse(String(event.data)); }
      catch { return; }
      if (message.req_id !== reqId) return;
      if (message.error) {
        finish(new Error(`DERIV_${message.error.code || "API_ERROR"}:${message.error.message || "Request rejected"}`));
        return;
      }
      finish(undefined, message);
    });
    socket.addEventListener("error", () => finish(new Error("DERIV_CONNECTION_FAILED")));
    socket.addEventListener("close", () => {
      if (!settled) finish(new Error("DERIV_CONNECTION_CLOSED"));
    });
  });
}

export async function getDerivActiveSymbols(): Promise<DerivActiveSymbol[]> {
  const result = await derivPublicRequest<DerivActiveSymbol[]>({ active_symbols: "full" });
  if (!Array.isArray(result.active_symbols)) throw new Error("DERIV_SYMBOL_CATALOGUE_INVALID");
  return result.active_symbols;
}

export async function getDerivContractsFor(symbol: string): Promise<DerivContractDefinition[]> {
  if (!/^[A-Za-z0-9_]{2,30}$/.test(symbol)) throw new Error("DERIV_SYMBOL_INVALID");
  const result = await derivPublicRequest<{ available?: DerivContractDefinition[] }>({ contracts_for: symbol });
  const available = result.contracts_for?.available;
  if (!Array.isArray(available)) throw new Error("DERIV_CONTRACT_CATALOGUE_INVALID");
  return available;
}

export async function getDerivTickHistory(symbol: string, args: { count: number; start?: number; end?: number | "latest" }): Promise<DerivTickHistory> {
  if (!/^[A-Za-z0-9_]{2,30}$/.test(symbol)) throw new Error("DERIV_SYMBOL_INVALID");
  if (!Number.isInteger(args.count) || args.count < 1 || args.count > 1000) throw new Error("DERIV_TICK_COUNT_INVALID");
  if (args.start !== undefined && (!Number.isSafeInteger(args.start) || args.start < 0)) throw new Error("DERIV_TICK_START_INVALID");
  const request: Record<string, unknown> = {
    ticks_history: symbol,
    count: args.count,
    end: args.end ?? "latest",
    style: "ticks",
  };
  if (args.start !== undefined) request.start = args.start;
  const result = await derivPublicRequest<DerivTickHistory>(request);
  const history = result.history;
  if (!history || !Array.isArray(history.prices) || !Array.isArray(history.times) || history.prices.length !== history.times.length) {
    throw new Error("DERIV_TICK_HISTORY_INVALID");
  }
  return history;
}


export async function getDerivCandleHistory(symbol: string, args: {
  count: number;
  granularity: number;
  start?: number;
  end?: number | "latest";
}) {
  const allowedGranularities = new Set([60, 120, 180, 300, 600, 900, 1800, 3600, 7200, 14400, 28800, 86400]);
  if (!/^[A-Za-z0-9_]{2,30}$/.test(symbol)) throw new Error("DERIV_SYMBOL_INVALID");
  if (!Number.isInteger(args.count) || args.count < 1 || args.count > 1000) throw new Error("DERIV_CANDLE_COUNT_INVALID");
  if (!allowedGranularities.has(args.granularity)) throw new Error("DERIV_GRANULARITY_INVALID");
  if (args.start !== undefined && (!Number.isSafeInteger(args.start) || args.start < 0)) throw new Error("DERIV_CANDLE_START_INVALID");

  const request: Record<string, unknown> = {
    ticks_history: symbol,
    count: args.count,
    end: args.end ?? "latest",
    style: "candles",
    granularity: args.granularity,
  };
  if (args.start !== undefined) request.start = args.start;
  const result = await derivPublicRequest<Array<{ open: string | number; high: string | number; low: string | number; close: string | number; epoch: number }>>(request);
  if (!Array.isArray(result.candles)) throw new Error("DERIV_CANDLE_HISTORY_INVALID");
  return result.candles.map(candle => ({
    open: Number(candle.open),
    high: Number(candle.high),
    low: Number(candle.low),
    close: Number(candle.close),
    epoch: Number(candle.epoch),
  })).filter(candle =>
    Number.isFinite(candle.open) && Number.isFinite(candle.high) &&
    Number.isFinite(candle.low) && Number.isFinite(candle.close) &&
    Number.isSafeInteger(candle.epoch) && candle.epoch > 0
  );
}

export async function getDerivProposal(input: {
  symbol: string;
  contractType: string;
  amount: number;
  currency: string;
  duration: number;
  durationUnit: "t" | "s" | "m" | "h" | "d";
  barrier?: string;
}) {
  if (!/^[A-Za-z0-9_]{2,30}$/.test(input.symbol) || !/^[A-Z0-9]{2,20}$/.test(input.currency) ||
      !Number.isFinite(input.amount) || input.amount <= 0 || !Number.isInteger(input.duration) || input.duration < 1) {
    throw new Error("DERIV_PROPOSAL_INPUT_INVALID");
  }
  const result = await derivPublicRequest<Record<string, unknown>>({
    proposal: 1,
    amount: input.amount,
    basis: "stake",
    contract_type: input.contractType,
    currency: input.currency,
    duration: input.duration,
    duration_unit: input.durationUnit,
    underlying_symbol: input.symbol,
    ...(input.barrier ? { barrier: input.barrier } : {}),
  });
  if (!result.proposal || typeof result.proposal !== "object") throw new Error("DERIV_PROPOSAL_INVALID");
  return result.proposal;
}


export type VarbanDerivedContract = "RISE_FALL" | "EVEN_ODD" | "MATCHES_DIFFERS" | "OVER_UNDER" | "RESET_CALL_PUT";
export type VarbanDerivedSide = "RISE" | "FALL" | "EVEN" | "ODD" | "MATCHES" | "DIFFERS" | "OVER" | "UNDER" | "RESET_CALL" | "RESET_PUT";

export function mapVarbanContract(type: VarbanDerivedContract, side: VarbanDerivedSide) {
  const mapping: Record<VarbanDerivedSide, { type: string; needsBarrier: boolean }> = {
    RISE: { type: "CALL", needsBarrier: false },
    FALL: { type: "PUT", needsBarrier: false },
    EVEN: { type: "DIGITEVEN", needsBarrier: false },
    ODD: { type: "DIGITODD", needsBarrier: false },
    MATCHES: { type: "DIGITMATCH", needsBarrier: true },
    DIFFERS: { type: "DIGITDIFF", needsBarrier: true },
    OVER: { type: "DIGITOVER", needsBarrier: true },
    UNDER: { type: "DIGITUNDER", needsBarrier: true },
    RESET_CALL: { type: "RESETCALL", needsBarrier: false },
    RESET_PUT: { type: "RESETPUT", needsBarrier: false },
  };
  const compatible: Record<VarbanDerivedContract, VarbanDerivedSide[]> = {
    RISE_FALL: ["RISE", "FALL"],
    EVEN_ODD: ["EVEN", "ODD"],
    MATCHES_DIFFERS: ["MATCHES", "DIFFERS"],
    OVER_UNDER: ["OVER", "UNDER"],
    RESET_CALL_PUT: ["RESET_CALL", "RESET_PUT"],
  };
  if (!compatible[type]?.includes(side)) throw new Error("DERIV_CONTRACT_SIDE_MISMATCH");
  return mapping[side];
}

const DERIV_TO_VARBAN: Record<string, { type: "RISE_FALL" | "EVEN_ODD" | "MATCHES_DIFFERS" | "OVER_UNDER" | "RESET_CALL_PUT"; side: "RISE" | "FALL" | "EVEN" | "ODD" | "MATCHES" | "DIFFERS" | "OVER" | "UNDER" | "RESET_CALL" | "RESET_PUT" }> = {
  CALL: { type: "RISE_FALL", side: "RISE" }, PUT: { type: "RISE_FALL", side: "FALL" },
  DIGITEVEN: { type: "EVEN_ODD", side: "EVEN" }, DIGITODD: { type: "EVEN_ODD", side: "ODD" },
  DIGITMATCH: { type: "MATCHES_DIFFERS", side: "MATCHES" }, DIGITDIFF: { type: "MATCHES_DIFFERS", side: "DIFFERS" },
  DIGITOVER: { type: "OVER_UNDER", side: "OVER" }, DIGITUNDER: { type: "OVER_UNDER", side: "UNDER" },
  RESETCALL: { type: "RESET_CALL_PUT", side: "RESET_CALL" }, RESETPUT: { type: "RESET_CALL_PUT", side: "RESET_PUT" },
};

function derivDurationRange(minValue: unknown, maxValue: unknown): Record<string, { min: number; max: number }> {
  const parse = (value: unknown) => {
    const match = /^(\d+(?:\.\d+)?)([smhdt])$/.exec(String(value || ""));
    return match ? { amount: Number(match[1]), unit: match[2] } : null;
  };
  const min = parse(minValue), max = parse(maxValue);
  if (!min || !max) return {};
  if (min.unit === "t" && max.unit === "t") {
    return { ticks: { min: Math.ceil(min.amount), max: Math.floor(max.amount) } };
  }
  if (min.unit === "t" || max.unit === "t") return {};
  const seconds = (amount: number, unit: string) => amount * (unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : 86400);
  const minSeconds = seconds(min.amount, min.unit), maxSeconds = seconds(max.amount, max.unit);
  const result: Record<string, { min: number; max: number }> = {};
  for (const [unit, factor] of [["s", 1], ["m", 60], ["h", 3600], ["d", 86400]] as const) {
    const range = { min: Math.ceil(minSeconds / factor), max: Math.floor(maxSeconds / factor) };
    if (range.max >= range.min) result[unit] = range;
  }
  return result;
}

export async function getVarbanDerivedContractCatalogue(symbol: string) {
  const symbols = await getDerivActiveSymbols();
  const activeSymbol = symbols.find(item => item.underlying_symbol === symbol);
  if (!activeSymbol || activeSymbol.market !== "synthetic_index" || activeSymbol.is_trading_suspended === 1) {
    throw new Error("DERIV_SYMBOL_NOT_SYNTHETIC_OR_UNAVAILABLE");
  }
  const catalogue = await getDerivContractsFor(symbol);
  const contracts = new Map<string, {
    type: string; sides: Array<{ side: string; derivType: string; durations: Record<string, { min: number; max: number }> }>;
  }>();
  for (const definition of catalogue) {
    const mapped = DERIV_TO_VARBAN[String(definition.contract_type || "").toUpperCase()];
    if (!mapped) continue;
    const durations = derivDurationRange(definition.min_contract_duration, definition.max_contract_duration);
    if (!Object.keys(durations).length) continue;
    const group = contracts.get(mapped.type) || { type: mapped.type, sides: [] };
    const existing = group.sides.find(item => item.side === mapped.side && item.derivType === String(definition.contract_type).toUpperCase());
    if (existing) {
      for (const [unit, range] of Object.entries(durations)) {
        const prior = existing.durations[unit];
        existing.durations[unit] = prior
          ? { min: Math.min(prior.min, range.min), max: Math.max(prior.max, range.max) }
          : range;
      }
    } else {
      group.sides.push({ side: mapped.side, derivType: String(definition.contract_type).toUpperCase(), durations });
    }
    contracts.set(mapped.type, group);
  }
  return {
    provider: "DERIV" as const,
    symbol,
    name: activeSymbol.underlying_symbol_name || symbol,
    pipSize: Number(activeSymbol.pip_size ?? 2),
    contracts: [...contracts.values()],
    checkedAt: Date.now(),
  };
}

export async function getVarbanDerivedProposal(input: {
  symbol: string;
  type: VarbanDerivedContract;
  side: VarbanDerivedSide;
  digit: number;
  stake: number;
  duration: number;
  unit: "ticks" | "s" | "m" | "h" | "d";
  currency?: string;
}) {
  if (!Number.isInteger(input.digit) || input.digit < 0 || input.digit > 9 ||
      !Number.isFinite(input.stake) || input.stake <= 0 || !Number.isInteger(input.duration) || input.duration < 1) {
    throw new Error("DERIV_PROPOSAL_INPUT_INVALID");
  }
  const mapped = mapVarbanContract(input.type, input.side);
  const durationUnit = input.unit === "ticks" ? "t" : input.unit;
  const symbols = await getDerivActiveSymbols();
  const activeSymbol = symbols.find(item => item.underlying_symbol === input.symbol);
  if (!activeSymbol || activeSymbol.market !== "synthetic_index" || activeSymbol.is_trading_suspended === 1) {
    throw new Error("DERIV_SYMBOL_NOT_SYNTHETIC_OR_UNAVAILABLE");
  }
  const definitions = await getDerivContractsFor(input.symbol);
  const candidates = definitions.filter(item => item.contract_type === mapped.type);
  if (!candidates.length) throw new Error("DERIV_CONTRACT_NOT_OFFERED");
  const parseDuration = (value: unknown) => {
    const match = /^(\d+(?:\.\d+)?)([smhdt])$/.exec(String(value || ""));
    return match ? { amount: Number(match[1]), unit: match[2] } : null;
  };
  const toSeconds = (amount: number, unit: string) =>
    amount * (unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : unit === "d" ? 86400 : NaN);
  const supportsDuration = (candidate: DerivContractDefinition) => {
    const minimum = parseDuration(candidate.min_contract_duration);
    const maximum = parseDuration(candidate.max_contract_duration);
    if (!minimum || !maximum) return false;
    if (durationUnit === "t" && minimum.unit === "t" && maximum.unit === "t") {
      return input.duration >= minimum.amount && input.duration <= maximum.amount;
    }
    if (durationUnit !== "t" && minimum.unit !== "t" && maximum.unit !== "t") {
      const requestedSeconds = toSeconds(input.duration, durationUnit);
      return requestedSeconds >= toSeconds(minimum.amount, minimum.unit) &&
        requestedSeconds <= toSeconds(maximum.amount, maximum.unit);
    }
    return false;
  };
  const definition = candidates.find(supportsDuration);
  if (!definition) throw new Error("DERIV_DURATION_NOT_OFFERED");
  const proposal = await getDerivProposal({
    symbol: input.symbol,
    contractType: mapped.type,
    amount: input.stake,
    currency: input.currency || "USD",
    duration: input.duration,
    durationUnit,
    ...(mapped.needsBarrier ? { barrier: String(input.digit) } : {}),
  });
  const askPrice = Number(proposal.ask_price);
  const payout = Number(proposal.payout);
  const proposalId = String(proposal.id || "");
  if (!proposalId || !Number.isFinite(askPrice) || askPrice <= 0 || !Number.isFinite(payout) || payout < askPrice) {
    throw new Error("DERIV_PROPOSAL_RESPONSE_INVALID");
  }
  const tickHistory = await getDerivTickHistory(input.symbol, { count: 1, end: "latest" });
  const spot = Number(tickHistory.prices[tickHistory.prices.length - 1]);
  const spotTime = Number(tickHistory.times[tickHistory.times.length - 1]);
  if (!Number.isFinite(spot) || spot <= 0 || !Number.isFinite(spotTime) || spotTime <= 0 ||
      Date.now() - spotTime * 1000 > 5_000) throw new Error("DERIV_ENTRY_TICK_STALE");
  return {
    provider: "DERIV" as const,
    symbol: input.symbol,
    contractType: mapped.type,
    proposalId,
    askPrice,
    payout,
    spot,
    spotTime,
    pipSize: Number(activeSymbol.pip_size ?? 2),
    longcode: typeof proposal.longcode === "string" ? proposal.longcode : "",
    duration: input.duration,
    durationUnit,
    quotedAt: Date.now(),
    definition,
  };
}
