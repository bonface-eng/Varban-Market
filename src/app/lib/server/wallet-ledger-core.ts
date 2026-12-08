export type WalletJournalAccount =
  | "customer_wallet_liability"
  | "provider_clearing"
  | "withdrawal_payable"
  | "provider_cash"
  | "automation_revenue"
  | "platform_revenue"
  | "customer_contract_escrow"
  | "house_bankroll"
  | "house_liability_reserve";

export type WalletJournalLine = {
  account: WalletJournalAccount;
  debitCents: number;
  creditCents: number;
};

export type WalletJournalInput = {
  uid: string;
  transactionId: string;
  event: string;
  currency?: "USD";
  amount: number;
  lines: WalletJournalLine[];
  source: string;
  createdAt?: number;
  metadata?: Record<string, string | number | boolean | null>;
};

export type WalletJournalPosting = {
  schemaVersion: 1;
  postingId: string;
  uid: string;
  transactionId: string;
  event: string;
  currency: "USD";
  amountCents: number;
  lines: WalletJournalLine[];
  totalDebitsCents: number;
  totalCreditsCents: number;
  source: string;
  status: "POSTED";
  immutable: true;
  createdAt: number;
  metadata: Record<string, string | number | boolean | null>;
};

export function toUsdCents(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("LEDGER_INVALID_AMOUNT");
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || Math.abs(amount * 100 - cents) > 1e-7) {
    throw new Error("LEDGER_INVALID_AMOUNT");
  }
  return cents;
}

export function buildWalletJournalPosting(input: WalletJournalInput): WalletJournalPosting {
  if (!input.uid || !input.transactionId || !input.event || !input.source) throw new Error("LEDGER_INVALID_REFERENCE");
  if (input.currency && input.currency !== "USD") throw new Error("LEDGER_UNSUPPORTED_CURRENCY");
  const amountCents = toUsdCents(input.amount);
  if (!Array.isArray(input.lines) || input.lines.length < 2) throw new Error("LEDGER_INVALID_LINES");
  const lines = input.lines.map(line => {
    if (!line.account || !Number.isSafeInteger(line.debitCents) || !Number.isSafeInteger(line.creditCents) ||
        line.debitCents < 0 || line.creditCents < 0 ||
        (line.debitCents === 0) === (line.creditCents === 0)) throw new Error("LEDGER_INVALID_LINE");
    return { account: line.account, debitCents: line.debitCents, creditCents: line.creditCents };
  });
  const totalDebitsCents = lines.reduce((sum, line) => sum + line.debitCents, 0);
  const totalCreditsCents = lines.reduce((sum, line) => sum + line.creditCents, 0);
  if (totalDebitsCents !== totalCreditsCents || totalDebitsCents !== amountCents) {
    throw new Error("LEDGER_UNBALANCED_POSTING");
  }
  const postingId = [input.uid, input.transactionId, input.event].join(":");
  return {
    schemaVersion: 1, postingId, uid: input.uid, transactionId: input.transactionId,
    event: input.event, currency: "USD", amountCents, lines,
    totalDebitsCents, totalCreditsCents, source: input.source, status: "POSTED",
    immutable: true, createdAt: input.createdAt ?? Date.now(), metadata: input.metadata ?? {},
  };
}
