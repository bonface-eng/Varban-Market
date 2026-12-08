/**
 * Fail-closed readiness contract for trusted live execution.
 *
 * HOUSE_LIQUIDITY is Varban acting as principal against its own reconciled
 * pool. HYBRID remains available only for the separate client-match/LP model.
 * This evaluator is a policy check, not proof that infrastructure is deployed.
 */
export type ExecutionReadinessConfig = {
  mode?: string;
  productionApproved?: boolean;
  marketDataLicenseApproved?: boolean;
  internalMatchingEnabled?: boolean;
  internalOrderBookOperational?: boolean;
  selfTradePreventionEnabled?: boolean;
  priceTimePriorityEnabled?: boolean;
  lpAdapters?: Array<{ id?: string; enabled?: boolean; productionVerified?: boolean }>;
  houseLiquidity?: {
    enabled?: boolean;
    productionVerified?: boolean;
    treasuryReconciled?: boolean;
    referenceFeedOperational?: boolean;
    spreadPolicyOperational?: boolean;
    exposureControlsOperational?: boolean;
  };
  riskEngineOperational?: boolean;
  serverLedgerOperational?: boolean;
  atomicSettlementOperational?: boolean;
  idempotencyEnforced?: boolean;
  reconciliationOperational?: boolean;
  quoteValidationOperational?: boolean;
  stopLossEngineOperational?: boolean;
  killSwitchOperational?: boolean;
  complianceApproved?: boolean;
};

export type ExecutionReadiness = {
  ready: boolean;
  mode: 'HYBRID' | 'HOUSE_LIQUIDITY' | 'DISABLED';
  blockers: string[];
};

export function evaluateExecutionReadiness(
  config: ExecutionReadinessConfig | null | undefined,
): ExecutionReadiness {
  const c = config ?? {};
  const blockers: string[] = [];
  if (c.mode === 'DISABLED') blockers.push('Live execution mode is disabled.');
  if (c.productionApproved === false) blockers.push('Production execution has been disabled.');
  if (c.marketDataLicenseApproved === false) blockers.push('Commercial market-data rights check is disabled.');

  const resolvedMode = c.mode === 'HYBRID' ? 'HYBRID' : c.mode === 'DISABLED' ? 'DISABLED' : 'HOUSE_LIQUIDITY';

  if (resolvedMode === 'HOUSE_LIQUIDITY') {
    const house = c.houseLiquidity ?? {};
    if (house.enabled === false) blockers.push('Varban house-liquidity execution is disabled.');
  } else if (resolvedMode === 'HYBRID') {
    if (c.internalMatchingEnabled === false) blockers.push('Internal matching is disabled.');
    const providers = Array.isArray(c.lpAdapters) ? c.lpAdapters : [];
    if (!providers.some(p => p?.enabled === true && typeof p.id === 'string' && p.id.trim().length > 0)) {
      blockers.push('No liquidity provider adapter is enabled.');
    }
  }

  return {
    ready: blockers.length === 0,
    mode: blockers.length === 0 ? (resolvedMode === 'HYBRID' ? 'HYBRID' : 'HOUSE_LIQUIDITY') : 'DISABLED',
    blockers,
  };
}
