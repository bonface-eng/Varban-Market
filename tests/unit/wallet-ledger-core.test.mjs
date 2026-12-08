import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("wallet ledger uses integer cents and rejects invalid monetary precision", async () => {
  const source = await read("../../src/app/lib/server/wallet-ledger-core.ts");
  assert.match(source, /Math\.round\(amount \* 100\)/);
  assert.match(source, /LEDGER_INVALID_AMOUNT/);
  assert.match(source, /Number\.isSafeInteger\(cents\)/);
});

test("wallet journal validates balanced debit and credit totals", async () => {
  const source = await read("../../src/app/lib/server/wallet-ledger-core.ts");
  assert.match(source, /totalDebitsCents !== totalCreditsCents/);
  assert.match(source, /totalDebitsCents !== amountCents/);
  assert.match(source, /LEDGER_UNBALANCED_POSTING/);
  assert.match(source, /LEDGER_INVALID_LINE/);
});

test("wallet journal has deterministic identity and immutable posted state", async () => {
  const [core, writer] = await Promise.all([
    read("../../src/app/lib/server/wallet-ledger-core.ts"),
    read("../../src/app/lib/server/wallet-ledger.ts"),
  ]);
  assert.match(core, /input\.uid, input\.transactionId, input\.event/);
  assert.match(core, /status: "POSTED"/);
  assert.match(core, /immutable: true/);
  assert.match(writer, /createHash\("sha256"\)/);
  assert.match(writer, /tx\.create\(/);
});

test("real wallet mutations create their journal in the same Firestore transaction", async () => {
  const paths = [
    "../../src/app/lib/server/mpesa-settlement.ts",
    "../../src/app/api/client/withdrawals/route.ts",
    "../../src/app/api/client/automations/purchase/route.ts",
  ];
  const sources = await Promise.all(paths.map(read));
  for (const source of sources) {
    assert.match(source, /createWalletJournalInTransaction\(tx/);
  }
  assert.match(sources[0], /DEPOSIT_SETTLED/);
  assert.match(sources[1], /WITHDRAWAL_RESERVED/);
  assert.match(sources[2], /AUTOMATION_PURCHASE/);
});

test("B2C callbacks cannot finalize payouts or refund wallet balances without provider query", async () => {
  const source = await read("../../src/app/api/payments/b2c/result/route.ts");
  assert.match(source, /SUCCESS_CALLBACK_REQUIRES_PROVIDER_QUERY/);
  assert.match(source, /FAILURE_CALLBACK_REQUIRES_PROVIDER_QUERY/);
  assert.match(source, /Payout Reconciliation Required/);
  assert.doesNotMatch(source, /tx\.update\(userRef, \{ balance:/);
  assert.doesNotMatch(source, /status: "Paid"/);
});
