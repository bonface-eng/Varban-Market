import type { PayoutQuote } from './types';
import { getMarketPricingConfig } from './market-selector';

export const DEFAULT_HOUSE_EDGE = 0.05;

/**
 * Computes a fixed-odds quote from an explicitly supplied win probability.
 * Gross multiplier includes returned stake. For a fair binary contract with
 * probability p and house edge h: multiplier = (1 - h) / p.
 */
export function quotePayout(
  stake: number,
  winProbability: number,
  houseEdge = DEFAULT_HOUSE_EDGE,
): PayoutQuote {
  if (!Number.isFinite(stake) || stake <= 0) throw new Error('Stake must be a positive finite number.');
  if (!Number.isFinite(winProbability) || winProbability <= 0 || winProbability >= 1) {
    throw new Error('Win probability must be greater than 0 and less than 1.');
  }
  if (!Number.isFinite(houseEdge) || houseEdge < 0 || houseEdge >= 1) {
    throw new Error('House edge must be between 0% and 100%.');
  }

  const grossMultiplier = Math.floor((((1 - houseEdge) / winProbability) * 100) + 1e-9) / 100;
  const grossPayout = Math.round(stake * grossMultiplier * 100) / 100;
  const netProfit = Math.round((grossPayout - stake) * 100) / 100;
  const expectedClientValue = Math.round((winProbability * netProfit - (1 - winProbability) * stake) * 100) / 100;

  return {
    winProbability,
    houseEdge,
    grossMultiplier,
    grossPayout,
    netProfit,
    expectedClientValue,
    expectedHouseValue: -expectedClientValue,
  };
}

export function quoteForMarket(
  symbol: string,
  stake: number,
  winProbability: number,
): PayoutQuote {
  const config = getMarketPricingConfig(symbol);
  return quotePayout(stake, winProbability, config.houseEdge);
}

export function multiplierForProbability(
  winProbability: number,
  houseEdge = DEFAULT_HOUSE_EDGE,
): number {
  return quotePayout(1, winProbability, houseEdge).grossMultiplier;
}
