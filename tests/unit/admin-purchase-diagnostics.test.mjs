import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("admin purchase diagnostics are PIN-protected and explicitly dry-run only", async () => {
  const route = await read("../../src/app/api/admin/purchase-tests/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /mode: "dry_run"/);
  assert.match(route, /sideEffects: false/);
  assert.doesNotMatch(route, /runTransaction|createWalletJournalInTransaction|tx\.create|tx\.set|initiateMpesa|fetch\(/i);
});

test("VPS purchase diagnostics validate the live catalogue and preserve payment/provisioning release gates", async () => {
  const route = await read("../../src/app/api/admin/purchase-tests/route.ts");
  assert.match(route, /systemSettings\/vpsCatalog/);
  assert.match(route, /VPS_PROVIDER_ADAPTER_READY/);
  assert.match(route, /const paymentReady = false/);
  assert.match(route, /No provider create call or server provisioning/);
  const checkout = await read("../../src/app/client/vps/payment/page.tsx");
  assert.match(checkout, /const paymentEnabled = false/);
});

test("automation purchase diagnostics use server-side prices and simulated balance without changing real wallet state", async () => {
  const route = await read("../../src/app/api/admin/purchase-tests/route.ts");
  assert.match(route, /systemSettings\/automationPricing/);
  assert.match(route, /AUTOMATION_TEMPLATES/);
  assert.match(route, /simulatedBalance/);
  assert.match(route, /price\.enabled === true/);
  assert.doesNotMatch(route, /users\/\$\{|automationEntitlements|walletJournal|runTransaction/);
  const purchase = await read("../../src/app/api/client/automations/purchase/route.ts");
  assert.match(purchase, /db\.runTransaction/);
  assert.match(purchase, /verifyUser\(req\)/);
});

test("admin navigation exposes the purchase diagnostics workspace", async () => {
  const sidebar = await read("../../src/components/layout/AdminSidebar.tsx");
  assert.match(sidebar, /\/admin\/purchase-tests/);
});
