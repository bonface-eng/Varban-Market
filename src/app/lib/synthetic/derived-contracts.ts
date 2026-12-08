/**
 * @fileOverview Derived contract core registry.
 */

import { RiseFallRules } from "./contracts/rise-fall";
import { EvenOddRules } from "./contracts/even-odd";
import { MatchesDiffersRules } from "./contracts/matches-differs";
import { OverUnderRules } from "./contracts/over-under";
import { ResetCallPutRules } from "./contracts/reset-call-put";
import { DEFAULT_HOUSE_EDGE, multiplierForProbability } from './algorithms/house-edge';
import { getMarketPricingConfig } from './algorithms/market-selector';

export type ContractType = 'RISE_FALL' | 'EVEN_ODD' | 'MATCHES_DIFFERS' | 'OVER_UNDER' | 'RESET_CALL_PUT';
export type ContractSide = 'RISE' | 'FALL' | 'EVEN' | 'ODD' | 'MATCHES' | 'DIFFERS' | 'OVER' | 'UNDER' | 'RESET_CALL' | 'RESET_PUT';
export type DurationUnit = 'ticks' | 's' | 'm' | 'h' | 'd';

export const HOUSE_EDGE = DEFAULT_HOUSE_EDGE;
export const EARLY_EXIT_REFUND = 0.35;

export const CONTRACT_TYPES = [
  RiseFallRules,
  EvenOddRules,
  MatchesDiffersRules,
  OverUnderRules,
  ResetCallPutRules
];

export function lastDigit(price: number, pipSize = 2): number {
  const precision = Number.isInteger(pipSize) && pipSize >= 0 && pipSize <= 10 ? pipSize : 2;
  return Math.abs(Math.round(price * (10 ** precision))) % 10;
}

export function winChance(side: ContractSide, digit: number): number {
  switch (side) {
    case 'RISE': case 'FALL': return 0.5;
    case 'EVEN': case 'ODD': return 0.5;
    case 'MATCHES': return 0.1;
    case 'DIFFERS': return 0.9;
    case 'OVER': return (9 - digit) / 10;
    case 'UNDER': return digit / 10;
    case 'RESET_CALL': case 'RESET_PUT': return 0.5;
    default: return 0.5;
  }
}

export function isOfferable(side: ContractSide, digit: number): boolean {
  const p = winChance(side, digit);
  return p > 0 && p < 1;
}

export function payoutMultiplier(side: ContractSide, digit: number, symbol?: string): number {
  const p = winChance(side, digit);
  if (p <= 0) return 0;
  const edge = symbol ? getMarketPricingConfig(symbol).houseEdge : HOUSE_EDGE;
  return multiplierForProbability(p, edge);
}

export function durationMs(duration: number, unit: DurationUnit, tickMs = 500): number {
  if (unit === 'ticks') return duration * tickMs;
  const unitMs: Record<Exclude<DurationUnit, 'ticks'>, number> = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return duration * unitMs[unit];
}

export interface SettleInput {
  side: ContractSide;
  digit: number;
  entryPrice: number;
  resetPrice?: number | null;
  exitPrice: number;
  pipSize?: number;
}

/** Central settlement router */
export function didWin(input: SettleInput & { type: ContractType }): boolean {
  const contract = CONTRACT_TYPES.find(c => c.id === input.type);
  if (!contract) return false;
  return (contract as any).settle(input);
}

export interface DerivedContract {
  id: string;
  symbol: string;
  type: ContractType;
  side: ContractSide;
  digit: number;
  stake: number;
  multiplier: number;
  payout: number;
  entryPrice: number;
  entryTick: number;
  finalTick?: number | null;
  entryTime: number;
  duration: number;
  unit: DurationUnit;
  mode: 'DEMO' | 'REAL';
  status: 'OPEN' | 'WON' | 'LOST' | 'CLOSED_EARLY';
  resetPrice?: number | null;
  resetTick?: number | null;
  exitPrice?: number;
  exitTime?: number;
  pnl?: number;
  earlyExit?: boolean;
}
