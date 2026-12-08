import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const wallet = await readFile(new URL("../../src/app/client/wallet/WalletClient.tsx", import.meta.url), "utf8");

test("add-funds methods open dedicated accessible dialogs", () => {
  assert.match(wallet, /setSelectedDepositMethod\("mpesa"\)/);
  assert.match(wallet, /setSelectedDepositMethod\("card"\)/);
  assert.match(wallet, /setSelectedDepositMethod\("usdt"\)/);
  assert.match(wallet, /role="dialog" aria-modal="true"/);
  assert.match(wallet, /aria-labelledby="deposit-dialog-title"/);
  assert.match(wallet, /event\.key === "Escape"/);
});

test("M-Pesa dialog keeps the secure STK prompt and payment status flow", () => {
  assert.match(wallet, /Official M-Pesa number/);
  assert.match(wallet, /official phone number saved in your profile/);
  assert.match(wallet, /handleMpesaDeposit/);
  assert.match(wallet, /handleMpesaStatus/);
  assert.match(wallet, /\/api\/payments\/mpesa\/stk-push/);
});

test("card dialog collects amount and currency but never collects raw card credentials", () => {
  assert.match(wallet, /cardAmount/);
  assert.match(wallet, /cardCurrency/);
  assert.match(wallet, /PAYSTACK_CURRENCIES\.map/);
  assert.match(wallet, /Card checkout is temporarily paused/);
  assert.match(wallet, /Paystack's secure hosted checkout/);
  assert.doesNotMatch(wallet, /cardNumber|cardCvv|cardCVC|cardExpiry/);
  assert.match(wallet, /Secure card checkout unavailable/);
});

test("USDT dialog confirms destination, amount and transaction ID before manual review", () => {
  assert.match(wallet, /TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt/);
  assert.match(wallet, /Amount \(USDT\)/);
  assert.match(wallet, /TRON transaction ID/);
  assert.match(wallet, /handleCryptoDeposit/);
  assert.match(wallet, /\/api\/payments\/crypto\/trc20\/deposit/);
  assert.match(wallet, /Submission alone does not credit your USD balance/);
});

test("real-money deposit forms are gated from practice accounts", () => {
  assert.match(wallet, /Switch to your Real account to make a cash or crypto deposit/);
  assert.match(wallet, /Demo accounts cannot receive real-money deposits/);
});


test("Airtel Money is restored as a branded add-funds option without enabling unsafe payment initiation", async () => {
  const airtelRoute = await readFile(new URL("../../src/app/api/payments/airtel/ussd-push/route.ts", import.meta.url), "utf8");
  assert.match(wallet, /setSelectedDepositMethod\("airtel"\)/);
  assert.match(wallet, /Special:FilePath\/Airtel_logo\.svg/);
  assert.match(wallet, /Airtel Money deposit/);
  assert.match(wallet, /Temporarily paused/);
  assert.match(wallet, /signed Airtel callbacks, idempotent payment reconciliation and server-side wallet settlement/);
  assert.match(airtelRoute, /status: 503/);
  assert.match(airtelRoute, /No payment was initiated/);
});
