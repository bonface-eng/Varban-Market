import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("profile completion no longer requires SMS OTP and persists the official phone number", async () => {
  const profile = await read("../../src/components/account/ProfileTab.tsx");
  const completion = await read("../../src/app/lib/profile-completion.ts");
  assert.match(profile, /phone: cleanPhone/);
  assert.match(profile, /"\/api\/account\/profile"/);
  assert.doesNotMatch(profile, /handleSendOtp|handleVerifyOtp|otpSent|isPhoneVerified|phoneVerified/);
  assert.doesNotMatch(profile, /disabled=\{isSaving \|\| !/);
  assert.match(completion, /need\(isValidPhone\(text\(p\.phone\)\), "phone"/);
  assert.doesNotMatch(completion, /phoneVerified/);
});

test("customer and administrator M-Pesa prompts resolve the phone from the saved account profile", async () => {
  const customerPrompt = await read("../../src/app/api/payments/mpesa/stk-push/route.ts");
  const adminPrompt = await read("../../src/app/api/admin/mpesa-prompt/route.ts");
  assert.match(customerPrompt, /walletProfile\.profile\?\.phone \|\| walletProfile\.phoneNumber/);
  assert.match(adminPrompt, /profile\.phone \|\| userData\.phoneNumber/);
  assert.doesNotMatch(customerPrompt, /normalizeKenyanPhone\(\(body as Record<string, unknown>\)\.phoneNumber\)/);
  assert.doesNotMatch(adminPrompt, /normalizeKenyanPhone\(body\.phoneNumber\)/);
});

test("withdrawal payout recipient is read from the saved profile and not the browser request", async () => {
  const route = await read("../../src/app/api/client/withdrawals/route.ts");
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  assert.match(route, /const officialPhone = normalizeKenyanPhone\(profile\.profile\?\.phone \|\| profile\.phoneNumber/);
  assert.match(route, /payoutPhone: officialPhone/);
  assert.doesNotMatch(route, /normalizeKenyanPhone\(body\?\.phoneNumber\)/);
  assert.match(wallet, /Official M-Pesa number/);
  assert.match(wallet, /Payout destination · M-Pesa/);
});

test("withdrawal channel headers use the same M-Pesa and Tether logos as the deposit channels", async () => {
  const wallet = await read("../../src/app/client/wallet/WalletClient.tsx");
  const crypto = await read("../../src/components/CryptoWithdrawForm.tsx");
  const tetherLogo = "https://commons.wikimedia.org/wiki/Special:FilePath/Tether%20USDT.png";
  const mpesaLogo = "https://commons.wikimedia.org/wiki/Special:FilePath/M-PESA_LOGO-01.svg";
  assert.ok(wallet.includes(mpesaLogo));
  assert.ok(crypto.includes(tetherLogo));
  assert.match(wallet, /alt="M-PESA"/);
  assert.match(crypto, /alt="Tether USDT"/);
});
