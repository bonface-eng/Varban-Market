import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Daraja integration is production-explicit and keeps credentials server-only", async () => {
  const service = await read("../../src/app/lib/server/mpesa.ts");
  assert.match(service, /MPESA_ENVIRONMENT/);
  assert.match(service, /https:\/\/api\.safaricom\.co\.ke/);
  assert.match(service, /https:\/\/sandbox\.safaricom\.co\.ke/);
  assert.match(service, /Sandbox M-Pesa credentials cannot be used in a production deployment/);
  assert.match(service, /VERCEL_ENV === "production"/);
  for (const key of ["MPESA_CONSUMER_KEY", "MPESA_CONSUMER_SECRET", "MPESA_SHORTCODE", "MPESA_PASSKEY", "MPESA_CALLBACK_BASE_URL", "MPESA_KES_PER_USD"]) {
    assert.match(service, new RegExp(key));
  }
  assert.match(service, /Africa\/Nairobi/);
  assert.match(service, /stkpush\/v1\/processrequest/);
  assert.match(service, /stkpushquery\/v1\/query/);
  assert.match(service, /api\/payments\/mpesa\/callback/);
});

test("STK initiation authenticates the user and reserves an idempotent server ledger entry", async () => {
  const route = await read("../../src/app/api/payments/mpesa/stk-push/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /idempotency-key/i);
  assert.match(route, /mpesaIdempotency/);
  assert.match(route, /tx\.create\(paymentRef/);
  assert.match(route, /amountKes/);
  assert.match(route, /exchangeRateKesPerUsd/);
  assert.match(route, /isDemo: false/);
  assert.match(route, /mode: "REAL"/);
  assert.doesNotMatch(route, /userId\s*\|\|\s*body\.userId/);
  assert.match(route, /walletProfile\.profile\?\.phone \|\| walletProfile\.phoneNumber/);
  assert.doesNotMatch(route, /normalizeKenyanPhone\(\(body as Record<string, unknown>\)\.phoneNumber\)/);
});

test("pending M-Pesa payment lock is protected from client profile updates", async () => {
  const rules = await read("../../firestore.rules");
  const initiation = await read("../../src/app/api/payments/mpesa/stk-push/route.ts");
  assert.match(rules, /mpesaPendingPaymentId/);
  assert.match(initiation, /mpesaPendingPaymentId/);
  assert.match(initiation, /mpesaPendingPaymentId: transactionId/);
});

test("wallet settlement requires a Daraja STK query and is idempotent", async () => {
  const settlement = await read("../../src/app/lib/server/mpesa-settlement.ts");
  assert.match(settlement, /queryMpesaStk\(checkoutRequestId\)/);
  assert.match(settlement, /resultCode !== "0"/);
  assert.match(settlement, /db\.runTransaction/);
  assert.match(settlement, /current\.status === "Confirmed"/);
  assert.match(settlement, /status: "Confirmed"/);
  assert.match(settlement, /balance: Math\.round\(\(currentBalance \+ amountUsd\)/);
});

test("public callback is capability-bound and cannot credit from callback payload alone", async () => {
  const callback = await read("../../src/app/api/payments/mpesa/callback/route.ts");
  assert.match(callback, /hashMpesaCallbackToken/);
  assert.match(callback, /mpesaCallbackTokens/);
  assert.match(callback, /reconcileMpesaPayment/);
  assert.match(callback, /per-payment random capability token/);
  assert.doesNotMatch(callback, /balance\s*\+/);
});

test("authenticated status route reconciles pending and uncertain STK requests for the signed-in user's payment", async () => {
  const status = await read("../../src/app/api/payments/mpesa/status/route.ts");
  assert.match(status, /verifyUser\(req\)/);
  assert.match(status, /users\/\$\{user\.uid\}\/transactions/);
  assert.match(status, /reconcileMpesaPayment/);
  assert.match(status, /Initiating/);
  assert.match(status, /Pending/);
  assert.match(status, /InitiationUnknown/);
  assert.match(status, /checkoutRequestId/);
  assert.match(status, /reconciliationAttempted/);
});

test("client wallet calls server payment APIs instead of writing real balances", async () => {
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  assert.match(wallet, /authFetch\(user, "\/api\/payments\/mpesa\/stk-push"/);
  assert.match(wallet, /\/api\/payments\/mpesa\/status/);
  assert.match(wallet, /Switch to your Real account/);
  assert.doesNotMatch(wallet, /setDoc\([^\n]*balance|updateDoc\([^\n]*balance/);
});


test("STK retries are not blocked by a previous pending or uncertain attempt", async () => {
  const route = await read("../../src/app/api/payments/mpesa/stk-push/route.ts");
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  assert.doesNotMatch(route, /PAYMENT_PROMPT_TIMEOUT_MS|reconciliationUnavailable|retryAfterSeconds/);
  assert.doesNotMatch(route, /reconcileMpesaPayment/);
  assert.match(route, /mpesaPendingPaymentId: transactionId/);
  assert.match(route, /tx\.update\(userRef, \{ mpesaPendingPaymentId: null \}\)/);
  assert.match(route, /status: "InitiationUnknown"/);
  assert.match(wallet, /you may start another M-PESA request/);
  assert.match(wallet, /a new payment attempt is not blocked/);
});

test("all explicit non-zero Safaricom query results are terminal failures and release the pending pointer", async () => {
  const settlement = await read("../../src/app/lib/server/mpesa-settlement.ts");
  assert.match(settlement, /if \(!resultCode\) return \{ status: "Pending"/);
  assert.match(settlement, /status: "Failed"/);
  assert.match(settlement, /providerResultCode: resultCode/);
  assert.match(settlement, /mpesaPendingPaymentId === transactionId/);
  assert.match(settlement, /mpesaPendingPaymentId: null/);
});

test("Buy Goods STK sends the Till number as PartyB, independently of BusinessShortCode", async () => {
  const service = await read("../../src/app/lib/server/mpesa.ts");
  assert.match(service, /MPESA_TILL_NUMBER/);
  assert.match(service, /partyB/);
  assert.match(service, /BusinessShortCode: config\.shortcode/);
  assert.match(service, /PartyB: config\.partyB/);
});

test("wallet warns and disables M-Pesa STK until email and saved Kenyan phone are valid", async () => {
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  const route = await read("../../src/app/api/payments/mpesa/stk-push/route.ts");
  assert.match(wallet, /user\?\.emailVerified === true/);
  assert.match(wallet, /Verify your email address before using M-PESA deposits/);
  assert.match(wallet, /!emailVerified \|\| !hasValidOfficialPhone/);
  assert.match(route, /if \(!userBeforeReservation\.exists\) throw new Error\("ACCOUNT_NOT_FOUND"\)/);
  assert.match(route, /normalizeKenyanPhone\(walletProfile\.profile\?\.phone \|\| walletProfile\.phoneNumber/);
});


test("wallet STK uses a normalized customer-name account reference and keeps the payment tied to Firebase UID", async () => {
  const route = await read("../../src/app/api/payments/mpesa/stk-push/route.ts");
  assert.match(route, /walletProfile\.fullName/);
  assert.match(route, /walletProfile\.firstName, walletProfile\.lastName/);
  assert.match(route, /replace\(\/\[\^a-zA-Z0-9\]\/g, ""\)/);
  assert.match(route, /\.slice\(0, 12\)/);
  assert.match(route, /accountReference: customerAccountReference/);
  assert.match(route, /db\.doc\(`users\/\$\{user\.uid\}`\)/);
  assert.match(route, /userRef\.collection\("transactions"\)/);
  assert.match(route, /promptAccepted: true/);
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  assert.match(wallet, /Safaricom accepted the STK request/);
  assert.match(wallet, /result\.reused/);
});
