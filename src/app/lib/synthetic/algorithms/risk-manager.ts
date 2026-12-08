import type { ExposureSnapshot, RiskDecision, RiskLimits } from './types';

/** Conservative exposure check: liability is the maximum gross payout owed. */
export function evaluateContractRisk(
  stake: number,
  grossPayout: number,
  exposure: ExposureSnapshot,
  limits: RiskLimits,
): RiskDecision {
  const projectedLiability = Math.round((exposure.openLiability + grossPayout) * 100) / 100;
  if (!Number.isFinite(stake) || !Number.isFinite(grossPayout) || stake <= 0 || grossPayout < stake) {
    return { allowed: false, reason: 'INVALID_STAKE', projectedLiability };
  }
  if (stake > limits.maxStake) {
    return { allowed: false, reason: 'STAKE_LIMIT', projectedLiability };
  }
  if (exposure.openContracts + 1 > limits.maxOpenContracts) {
    return { allowed: false, reason: 'CONTRACT_LIMIT', projectedLiability };
  }
  if (projectedLiability > limits.maxOpenLiability) {
    return { allowed: false, reason: 'LIABILITY_LIMIT', projectedLiability };
  }
  return { allowed: true, projectedLiability };
}
