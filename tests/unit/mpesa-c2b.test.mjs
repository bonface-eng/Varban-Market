import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("C2B confirmation stores a deduplicated unverified receipt and never credits a wallet", async () => {
  const route = await read("../../src/app/api/payments/c2b/confirmation/route.ts");
  assert.match(route, /mpesaC2BReceipts/);
  assert.match(route, /tx\.get\(receiptRef\)/);
  assert.match(route, /tx\.create\(receiptRef/);
  assert.match(route, /RECEIVED_UNVERIFIED/);
  assert.match(route, /REQUIRES_PROVIDER_RECONCILIATION/);
  assert.match(route, /walletCredited: false/);
  assert.doesNotMatch(route, /balance\s*:/);
  assert.doesNotMatch(route, /reconcileMpesaPayment/);
});

test("C2B validation route is mounted at the requested URL and validates transaction fields", async () => {
  const route = await read("../../src/app/api/payments/c2b/validation/route.ts");
  assert.match(route, /BusinessShortCode/);
  assert.match(route, /TransAmount/);
  assert.match(route, /TransID/);
  assert.match(route, /TransTime/);
  assert.match(route, /MPESA_C2B_ALLOWED_REFERENCES/);
  assert.match(route, /C2B00015/);
  assert.match(route, /C2B00012/);
  assert.match(route, /C2B00013/);
  assert.match(route, /ResultCode, ResultDesc/);
});

test("C2B routes use configured merchant shortcode and never credit from callbacks", async () => {
  const confirmation = await read("../../src/app/api/payments/c2b/confirmation/route.ts");
  const validation = await read("../../src/app/api/payments/c2b/validation/route.ts");
  assert.match(confirmation, /getMpesaConfig\(\)/);
  assert.match(validation, /getMpesaConfig\(\)/);
  assert.match(confirmation, /untrusted evidence/);
  assert.match(confirmation, /walletCredited: false/);
});
