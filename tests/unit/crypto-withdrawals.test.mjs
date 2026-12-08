import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("crypto withdrawals reserve real wallet funds and validate a TRON destination", async () => {
  const route = await read("../../src/app/api/client/crypto-withdrawals/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /TRON_ADDRESS/);
  assert.match(route, /USDT_TRC20/);
  assert.match(route, /WITHDRAWAL_ALREADY_PENDING/);
  assert.match(route, /WITHDRAWAL_RESERVED/);
  assert.match(route, /withdrawalPendingId: transactionId/);
  assert.match(route, /settlementTargetMinutes: 15/);
  assert.match(route, /No transfer was sent/);
});

test("crypto settlement requires admin approval, KYC and a valid TRON transaction hash", async () => {
  const route = await read("../../src/app/api/admin/withdrawals/crypto-settle/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /TX_HASH/);
  assert.match(route, /payoutState !== "APPROVED_AWAITING_DISPATCH"/);
  assert.match(route, /verificationStatus \|\| ""\) !== "Verified"/);
  assert.match(route, /transactionHash: txHash/);
  assert.match(route, /WITHDRAWAL_SETTLED/);
  assert.match(route, /withdrawalPendingId: null/);
});

test("M-Pesa scheduled reconciliation is secret-protected and only settles stale requests with provider IDs", async () => {
  const route = await read("../../src/app/api/cron/mpesa/reconcile/route.ts");
  const config = await read("../../vercel.json");
  assert.match(route, /CRON_SECRET/);
  assert.match(route, /collectionGroup\("transactions"\)/);
  assert.match(route, /checkoutRequestId/);
  assert.match(route, /reconcileMpesaPayment/);
  assert.match(route, /STALE_AFTER_MS/);
  assert.match(config, /\/api\/cron\/mpesa\/reconcile/);
});

test("admin withdrawal list exposes crypto settlement details", async () => {
  const route = await read("../../src/app/api/admin/transactions/route.ts");
  const page = await read("../../src/app/admin/withdrawals/page.tsx");
  assert.match(route, /payoutAddress: data\.payoutAddress/);
  assert.match(route, /method: data\.method/);
  assert.match(page, /crypto-settle/);
  assert.match(page, /Record TRC20 settlement/);
});
