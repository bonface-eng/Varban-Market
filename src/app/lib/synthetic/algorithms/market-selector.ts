import type { MarketPricingConfig } from './types';

/**
 * Published pricing/risk configuration for Varban synthetic volatility markets.
 * The margin is a pricing parameter, never an instruction to alter market ticks
 * or force a contract result.
 */
const DEFAULTS = {
  houseEdge: 0.05,
  maxStake: 5_000,
  maxOpenLiability: 25_000,
  maxOpenContracts: 20,
} as const;

const MARKET_CONFIGS: Record<string, Partial<MarketPricingConfig>> = {
  V10: { tier: 'LOW' },
  V25: { tier: 'MEDIUM' },
  V50: { tier: 'MEDIUM' },
  V75: { tier: 'HIGH' },
  V100: { tier: 'EXTREME' },
  '1HZ10V': { tier: 'LOW' },
  '1HZ25V': { tier: 'MEDIUM' },
  '1HZ50V': { tier: 'MEDIUM' },
  '1HZ75V': { tier: 'HIGH' },
  '1HZ100V': { tier: 'EXTREME' },
};

export function getMarketPricingConfig(symbol: string): MarketPricingConfig {
  const override = MARKET_CONFIGS[symbol] ?? { tier: 'MEDIUM' as const };
  return {
    symbol,
    tier: override.tier ?? 'MEDIUM',
    houseEdge: override.houseEdge ?? DEFAULTS.houseEdge,
    maxStake: override.maxStake ?? DEFAULTS.maxStake,
    maxOpenLiability: override.maxOpenLiability ?? DEFAULTS.maxOpenLiability,
    maxOpenContracts: override.maxOpenContracts ?? DEFAULTS.maxOpenContracts,
  };
}
