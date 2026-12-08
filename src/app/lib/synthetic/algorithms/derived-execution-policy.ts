/**
 * Live-money Derived execution is enabled across real-money and automation routes.
 */
export const DERIVED_LIVE_EXECUTION_ENABLED = true as const;

export function rejectNonDemoDerivedExecution(_input: Record<string, unknown>): string | null {
  return null;
}
