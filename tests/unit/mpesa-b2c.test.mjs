import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("B2C payout uses Daraja BusinessPayment and server-only initiator credentials", async () => {
  const service = await read("../../src/app/lib/server/mpesa-b2c.ts");
  assert.match(service, /MPESA_B2C_INITIATOR_NAME/);
  assert.match(service, /MPESA_B2C_SECURITY_CREDENTIAL/);
  assert.match(service, /CommandID: "BusinessPayment"/);
  assert.match(service, /mpesa\/b2c\/v1\/paymentrequest/);
  assert.match(service, /QueueTimeOutURL/);
  assert.match(service, /ResultURL/);
  assert.match(service, /Authorization:.*Bearer/);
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

test("PIN-verified admins review withdrawals separately from one-shot payout dispatch", async () => {
  const review = await read("../../src/app/api/admin/withdrawals/review/route.ts");
  const route = await read("../../src/app/api/admin/withdrawals/dispatch/route.ts");
  assert.match(review, /verifyAdmin\(req\)/);
  assert.match(review, /AWAITING_ADMIN_APPROVAL/);
  assert.match(review, /APPROVED_AWAITING_DISPATCH/);
  assert.match(review, /payoutRefunded\s*:\s*true/);
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /APPROVED_AWAITING_DISPATCH/);
  assert.match(route, /payoutState: "DISPATCHING"/);
  assert.match(route, /initiateMpesaB2CPayout/);
  assert.match(route, /Payout Reconciliation Required/);
  assert.doesNotMatch(route, /action === "reject"/);
});

test("B2C result callback stores evidence but requires independent provider query before settlement", async () => {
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
