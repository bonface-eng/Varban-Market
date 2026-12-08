export type DerivedMarketTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH' | 'EXTREME';

export interface MarketPricingConfig {
  symbol: string;
  tier: DerivedMarketTier;
  houseEdge: number;
  maxStake: number;
  maxOpenLiability: number;
  maxOpenContracts: number;
}

export interface PayoutQuote {
  winProbability: number;
  houseEdge: number;
  grossMultiplier: number;
  grossPayout: number;
  netProfit: number;
  expectedClientValue: number;
  expectedHouseValue: number;
}

export interface ExposureSnapshot {
  openContracts: number;
  openStake: number;
  openLiability: number;
}

export interface RiskLimits {
  maxStake: number;
  maxOpenLiability: number;
  maxOpenContracts: number;
}

export interface RiskDecision {
  allowed: boolean;
  reason?: 'INVALID_STAKE' | 'STAKE_LIMIT' | 'CONTRACT_LIMIT' | 'LIABILITY_LIMIT';
  projectedLiability: number;
}

export interface AlgorithmAuditEvent {
  id: string;
  event: 'QUOTE_CREATED' | 'CONTRACT_ACCEPTED' | 'CONTRACT_SETTLED' | 'CONTRACT_EARLY_CLOSED' | 'RISK_REJECTED';
  symbol: string;
  contractId?: string;
  timestamp: number;
  details: Record<string, string | number | boolean | null>;
}
