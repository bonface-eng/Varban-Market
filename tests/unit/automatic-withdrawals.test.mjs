import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("automatic withdrawals do not require admin identity and are gated by verified KYC", async () => {
  const service = await read("../../src/app/lib/server/automatic-withdrawals.ts");
  assert.match(service, /verificationStatus \|\| ""\) !== "Verified"/);
  assert.match(service, /dispatchMode: "AUTOMATIC"/);
  assert.match(service, /payoutState: "DISPATCHING"/);
  assert.match(service, /initiateMpesaB2CPayout/);
  assert.match(service, /INITIATION_UNKNOWN/);
  assert.match(service, /isDemo !== false/);
  const clientDispatch = await read("../../src/app/api/client/withdrawals/dispatch/route.ts");
  assert.match(clientDispatch, /verifyUser\(req\)/);
  assert.doesNotMatch(clientDispatch, /verifyAdmin\(req\)/);
  assert.match(clientDispatch, /autoDispatchWithdrawal/);
});

test("new withdrawal requests attempt immediate automatic dispatch", async () => {
  const route = await read("../../src/app/api/client/withdrawals/route.ts");
  assert.match(route, /autoDispatchWithdrawal\(user\.uid, transactionId\)/);
  assert.match(route, /Pending Automatic Dispatch/);
});

test("scheduled queue processes legacy withdrawals awaiting admin approval", async () => {
  const route = await read("../../src/app/api/cron/withdrawals/auto-dispatch/route.ts");
  assert.match(route, /CRON_SECRET/);
  assert.match(route, /collectionGroup\("transactions"\)/);
  assert.match(route, /AWAITING_ADMIN_APPROVAL/);
  assert.match(route, /autoDispatchWithdrawal/);
  const config = JSON.parse(await read("../../vercel.json"));
  assert.ok(config.crons.some((cron) => cron.path === "/api/cron/withdrawals/auto-dispatch"));
});

test("PIN-verified withdrawal review is separate from one-shot payout dispatch", async () => {
  const review = await read("../../src/app/api/admin/withdrawals/review/route.ts");
  const dispatch = await read("../../src/app/api/admin/withdrawals/dispatch/route.ts");
  assert.match(review, /verifyAdmin\(req\)/);
  assert.match(review, /AWAITING_ADMIN_APPROVAL/);
  assert.match(review, /APPROVED_AWAITING_DISPATCH/);
  assert.match(review, /payoutRefunded\s*:\s*true/);
  assert.match(dispatch, /verifyAdmin\(req\)/);
  assert.match(dispatch, /APPROVED_AWAITING_DISPATCH/);
  assert.match(dispatch, /payoutState: "DISPATCHING"/);
  assert.match(dispatch, /initiateMpesaB2CPayout/);
  assert.match(dispatch, /Payout Reconciliation Required/);
  assert.doesNotMatch(dispatch, /action === "reject"/);
  const admin = await read("../../src/app/admin/withdrawals/page.tsx");
  assert.match(admin, /\/api\/admin\/withdrawals\/review/);
  assert.match(admin, /\/api\/admin\/withdrawals\/dispatch/);
});

test("B2C result callback correlates callback evidence but requires provider query before settlement", async () => {
  const route = await read("../../src/app/api/payments/b2c/result/route.ts");
  assert.match(route, /hashB2CToken/);
  assert.match(route, /mpesaB2CCallbackTokens/);
  assert.match(route, /originatorConversationId/);
  assert.match(route, /conversationId/);
  assert.match(route, /reportedKes === expectedKes/);
  assert.match(route, /phoneMatches/);
  assert.match(route, /SUCCESS_CALLBACK_REQUIRES_PROVIDER_QUERY/);
  assert.match(route, /FAILURE_CALLBACK_REQUIRES_PROVIDER_QUERY/);
  assert.match(route, /Payout Reconciliation Required/);
  assert.doesNotMatch(route, /status: "Paid"/);
  assert.doesNotMatch(route, /balance:/);
  assert.match(route, /db\.runTransaction/);
});

test("timeout callback never marks a payout paid or refunds an uncertain payout", async () => {
  const route = await read("../../src/app/api/payments/b2c/timeout/route.ts");
  assert.match(route, /TIMEOUT_REQUIRES_RECONCILIATION/);
  assert.doesNotMatch(route, /status: "Paid"/);
  assert.doesNotMatch(route, /balance:/);
});

test("withdrawal request locks USD reservation, KES conversion, and recipient on the server", async () => {
  const route = await read("../../src/app/api/client/withdrawals/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /exchangeRateKesPerUsd: rate/);
  assert.match(route, /payoutAmountKes/);
  assert.match(route, /payoutPhone: officialPhone/);
  assert.match(route, /profile\.profile\?\.phone \|\| profile\.phoneNumber/);
  assert.match(route, /withdrawalPendingId/);
  const rules = await read("../../firestore.rules");
  assert.match(rules, /withdrawalPendingId/);
  assert.match(route, /tx\.create\(paymentRef/);
  assert.match(route, /balance: Math\.round\(\(balance - amount\)/);
});

test("wallet and admin UIs use the secured server withdrawal endpoints", async () => {
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  const admin = await read("../../src/app/admin/withdrawals/page.tsx");
  assert.match(wallet, /\/api\/client\/withdrawals/);
  assert.match(wallet, /withdrawAmount/);
  assert.match(wallet, /exchangeRateKesPerUsd/);
  assert.match(admin, /\/api\/admin\/withdrawals\/dispatch/);
  assert.doesNotMatch(admin, /updateDoc\(tx\.docRef/);
  assert.doesNotMatch(admin, /increment\(amt\)/);
});
