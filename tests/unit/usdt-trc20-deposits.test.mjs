import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("USDT TRC20 wallet is displayed with exact address and supported Wikimedia logos", () => {
  const form = read("src/components/CryptoDepositForm.tsx");
  assert.match(form, /TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt/);
  assert.match(form, /Tether%20USDT\.png/);
  assert.match(form, /Tron\.network%20logo\.svg/);
  assert.match(form, /TRC20 network/);
  assert.match(form, /Copy wallet address/);
});

test("customer USDT deposit submission is authenticated, validates TxID and reserves it uniquely", () => {
  const route = read("src/app/api/payments/crypto/trc20/deposit/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /\[a-fA-F0-9\]\{64\}/);
  assert.match(route, /amountUsdt/);
  assert.match(route, /cryptoDepositClaims/);
  assert.match(route, /tx\.create\(claimRef/);
  assert.match(route, /tx\.create\(transactionRef/);
  assert.match(route, /TXID_ALREADY_SUBMITTED/);
  assert.doesNotMatch(route, /tx\.update\(userRef/);
  assert.doesNotMatch(route, /balance:/);
});

test("admin approval validates TRON USDT destination, token contract and actual verified amount", () => {
  const route = read("src/app/api/admin/transactions/review/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt/);
  assert.match(route, /TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t/);
  assert.match(route, /claim\.uid !== userId/);
  assert.match(route, /claim\.txHash !== String\(transaction\.txHash\)\.toLowerCase\(\)/);
  assert.match(route, /Number\(claim\.amountUsdt\) !== amountUsdt/);
  assert.match(route, /body\.confirmedOnChain !== true/);
  assert.match(route, /body\.verifiedAmountUsdt/);
  assert.match(route, /commitAdminLedgerAction/);
});

test("admin deposit queue displays TRON evidence and requires a verified amount before approval", () => {
  const page = read("src/app/admin/deposits/page.tsx");
  assert.match(page, /Verified USDT/);
  assert.match(page, /confirmedOnChain/);
  assert.match(page, /verifiedAmountUsdt/);
  assert.match(page, /tronscan\.org/);
  assert.match(page, /official TRON USDT contract/);
});
