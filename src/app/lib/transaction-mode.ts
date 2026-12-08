export type AccountMode = "REAL" | "DEMO";

export type ModeTaggedTransaction = {
  isDemo?: boolean | null;
};

/**
 * Keep wallet activity aligned with the selected account.
 * Legacy records without an isDemo flag are treated as real transactions.
 */
export function filterTransactionsByMode<T extends ModeTaggedTransaction>(
  transactions: readonly T[],
  mode: AccountMode,
): T[] {
  return transactions.filter((transaction) =>
    mode === "DEMO" ? transaction.isDemo === true : transaction.isDemo !== true,
  );
}
