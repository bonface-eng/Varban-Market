/**
 * @fileOverview Core deterministic synthetic signal engine.
 * Produces repeatable synthetic index prices from an absolute time anchor.
 * These values are generated locally and are not externally sourced market data.
 */

import { z } from "zod";

export const SyntheticConfigSchema = z.object({
  symbol: z.string(),
  active: z.boolean().default(true),
  allowTrades: z.boolean().default(true),
  volatility: z.number().min(1).max(300),
  driftPerHour: z.number().min(-5).max(5).default(0),
  tickMs: z.number().default(500), // Updated to 500ms for sub-second precision
  houseMargin: z.number().min(1).max(20).default(4),
  minStake: z.number().default(1),
  maxStake: z.number().default(5000),
  maxPayoutMultiplier: z.number().default(9.5),
  contractLengths: z.array(z.number()).default([1, 5, 10, 30, 60]),
  anchorTick: z.number().default(0),
  anchorPrice: z.number(),
});

export type SyntheticConfig = z.infer<typeof SyntheticConfigSchema>;

/**
 * RECENT ANCHOR (Oct 30 2024)
 * This prevents the loop from running for billions of ticks.
 */
// 2024-10-30T00:00:00Z converted to 500ms tick indices.
const RECENT_ANCHOR = Math.floor(1730300000 * 1000 / 500);

export const DEFAULT_SYNTHETIC_CONFIGS: Record<string, SyntheticConfig> = {
  V10: { symbol: "V10", active: true, allowTrades: true, volatility: 10, driftPerHour: 0, tickMs: 500, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: RECENT_ANCHOR, anchorPrice: 6000 },
  V25: { symbol: "V25", active: true, allowTrades: true, volatility: 25, driftPerHour: 0, tickMs: 500, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: RECENT_ANCHOR, anchorPrice: 2400 },
  V50: { symbol: "V50", active: true, allowTrades: true, volatility: 50, driftPerHour: 0, tickMs: 500, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: RECENT_ANCHOR, anchorPrice: 1200 },
  V75: { symbol: "V75", active: true, allowTrades: true, volatility: 75, driftPerHour: 0, tickMs: 500, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: RECENT_ANCHOR, anchorPrice: 600000 },
  V100: { symbol: "V100", active: true, allowTrades: true, volatility: 100, driftPerHour: 0, tickMs: 500, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: RECENT_ANCHOR, anchorPrice: 1000 },
  "1HZ10V": { symbol: "1HZ10V", active: true, allowTrades: true, volatility: 10, driftPerHour: 0, tickMs: 1000, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: 1730300000, anchorPrice: 6000 },
  "1HZ25V": { symbol: "1HZ25V", active: true, allowTrades: true, volatility: 25, driftPerHour: 0, tickMs: 1000, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: 1730300000, anchorPrice: 2400 },
  "1HZ50V": { symbol: "1HZ50V", active: true, allowTrades: true, volatility: 50, driftPerHour: 0, tickMs: 1000, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: 1730300000, anchorPrice: 1200 },
  "1HZ75V": { symbol: "1HZ75V", active: true, allowTrades: true, volatility: 75, driftPerHour: 0, tickMs: 1000, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: 1730300000, anchorPrice: 600000 },
  "1HZ100V": { symbol: "1HZ100V", active: true, allowTrades: true, volatility: 100, driftPerHour: 0, tickMs: 1000, houseMargin: 4, minStake: 1, maxStake: 5000, maxPayoutMultiplier: 9.5, contractLengths: [1, 5, 10, 30, 60], anchorTick: 1730300000, anchorPrice: 1000 },
};

/** Stable deterministic hash mapped to the open interval (0, 1). */
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Avalanche the FNV-1a state so nearby strings do not produce nearby phases.
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return ((h >>> 0) + 0.5) / 4294967296;
}

/**
 * Deterministic, random-access synthetic price model.
 *
 * The former implementation restarted every requested window at anchorPrice,
 * so the same tick had a different price depending on the requested range.
 * Here, each tick is evaluated from an absolute anchor using a seeded
 * multi-scale log-price signal. It is repeatable, continuous between ticks,
 * and does not require replaying millions of prior ticks.
 *
 * Volatility is annualized. The multi-scale components approximate correlated
 * movement at progressively longer horizons; drift remains a per-hour rate.
 */
export function getZ(secret: string, symbol: string, tick: number): number {
  const u1 = hash(`${secret}:${symbol}:${tick}:u1`);
  const u2 = hash(`${secret}:${symbol}:${tick}:u2`);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function priceAtOffset(secret: string, config: SyntheticConfig, offset: number): number {
  if (offset <= 0) return config.anchorPrice;

  const tickSeconds = config.tickMs / 1000;
  const sigmaPerTick = (config.volatility / 100) * Math.sqrt(tickSeconds / (365 * 24 * 3600));
  const driftPerTick = (config.driftPerHour / 100) * (tickSeconds / 3600);
  let logMove = driftPerTick * offset;

  // Dyadic periods provide correlated variation from individual ticks to
  // multi-year horizons while making the result independent of query range.
  for (let octave = 1; octave <= 30; octave++) {
    const period = 2 ** octave;
    const phase = hash(`${secret}:${config.symbol}:phase:${period}`) * 2 * Math.PI;
    const amplitude = sigmaPerTick * Math.sqrt(period / 2) * 0.5;
    const angle = (2 * Math.PI * (offset % period)) / period;
    logMove += amplitude * (Math.sin(angle + phase) - Math.sin(phase));
  }

  const rawPrice = config.anchorPrice * Math.exp(logMove);
  if (!Number.isFinite(rawPrice)) return rawPrice > 0 ? Number.MAX_SAFE_INTEGER : 0;
  return Math.round(rawPrice * 100) / 100;
}

/** Returns an absolute, deterministic range of prices in O(count * log horizon). */
export function getPriceRange(
  secret: string,
  config: SyntheticConfig,
  fromTick: number,
  count: number
): { tick: number; price: number; time: number }[] {
  if (!Number.isFinite(fromTick) || !Number.isInteger(fromTick)) {
    throw new Error("fromTick must be a finite integer");
  }
  if (!Number.isFinite(count) || !Number.isInteger(count) || count < 0 || count > 900) {
    throw new Error("count must be an integer between 0 and 900");
  }
  if (!Number.isFinite(config.tickMs) || config.tickMs <= 0 ||
      !Number.isFinite(config.anchorPrice) || config.anchorPrice <= 0 ||
      !Number.isFinite(config.volatility) || config.volatility < 0) {
    throw new Error("Invalid synthetic market configuration");
  }

  const firstTick = Math.max(config.anchorTick, fromTick);
  const results: { tick: number; price: number; time: number }[] = [];
  for (let i = 0; i < count; i++) {
    const tick = firstTick + i;
    const offset = tick - config.anchorTick;
    results.push({
      tick,
      price: priceAtOffset(secret, config, offset),
      time: tick * config.tickMs,
    });
  }
  return results;
}

/** Returns the price at a specific tick index (Legacy wrapper) */
export function getPriceAtTick(secret: string, config: SyntheticConfig, targetTick: number): number {
  const range = getPriceRange(secret, config, targetTick, 1);
  return range[0]?.price || config.anchorPrice;
}
