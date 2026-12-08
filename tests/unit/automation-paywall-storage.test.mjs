import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("automation purchases are server-priced and debited atomically from the real wallet", async () => {
  const route = await read("../../src/app/api/client/automations/purchase/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /systemSettings\/automationPricing/);
  assert.match(route, /db\.runTransaction/);
  assert.match(route, /balance - priceUsd/);
  assert.match(route, /automationEntitlements/);
  assert.match(route, /tx\.create\(paymentRef/);
  assert.doesNotMatch(route, /body\.price|body\.amount/);
});

test("automation execution is unlocked without paywall entitlement gates while rules keep entitlements server-only", async () => {
  const engine = await read("../../src/app/lib/automations/use-automation-engine.ts");
  const rules = await read("../../firestore.rules");
  assert.doesNotMatch(engine, /entitlementSnapshot\.data\(\)\?\.status !== 'active'/);
  assert.match(rules, /match \/automationEntitlements\/\{templateId\}/);
  assert.match(rules, /allow create, update, delete: if false/);
  assert.doesNotMatch(rules, /allow create: if isOwner\(userId\)[\s\S]{0,160}automationEntitlements/);
});

test("admin pricing writes require a verified admin PIN session and live worker evaluates enabled live bots", async () => {
  const route = await read("../../src/app/api/admin/automation-pricing/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /priceUsd < 0 \|\| priceUsd > 1000/);
  assert.match(route, /updatedBy: admin\.uid/);
  const live = await read("../../src/app/lib/server/derived-live-execution.ts");
  assert.match(live, /ensureDerivedLiveReady/);
  assert.match(live, /automation\.enabled !== true/);
  const worker = await read("../../src/app/lib/server/derived-automation-worker.ts");
  assert.match(worker, /ensureDerivedLiveReady/);
  assert.match(worker, /config\.executionMode === "DEMO"/);
});

test("storage listing waits for Firebase auth hydration and reports the configured bucket", async () => {
  const page = await read("../../src/app/admin/storage/page.tsx");
  const api = await read("../../src/app/api/storage/list/route.ts");
  assert.match(page, /loading: authLoading/);
  assert.match(page, /if \(authLoading\) return/);
  assert.match(page, /\[currentPrefix, user\?\.uid, authLoading\]/);
  assert.match(page, /Bucket: \{bucketName\}/);
  assert.ok(api.includes("bucketName: R2_BUCKET_NAME"));
});


test("temporary pricing API failures do not erase owned automation access", async () => {
  const workspace = await read("../../src/components/automations/AutomationsWorkspace.tsx");
  assert.match(workspace, /onSnapshot\(\s*collection\(db, `users\/\$\{user\.uid\}\/automationEntitlements`\)/);
  assert.match(workspace, /varban:automation-entitlements:/);
  assert.match(workspace, /Preserve last-known display access on transient listener failures/);
  assert.doesNotMatch(workspace, /setEntitlements\(owned\);[\s\S]{0,100}if \(owned\.length === 0\) setTab\("discover"\);[\s\S]{0,20}setWalletBalance/);
});

test("Derived worker heartbeat outages are retryable and do not revoke automation enablement", async () => {
  const worker = await read("../../src/app/lib/server/derived-automation-worker.ts");
  const terminal = worker.slice(worker.indexOf("const terminalOrderErrors"), worker.indexOf("]);"));
  assert.doesNotMatch(terminal, /DURABLE_AUTOMATION_WORKER_UNAVAILABLE/);
  assert.match(worker, /A missed worker heartbeat is an infrastructure outage/);
  assert.match(worker, /state: isTerminal \? "BLOCKED" : terminal \? "DEAD" : "PENDING"/);
  assert.match(worker, /liveExecutionLockUntil: 0/);
  assert.doesNotMatch(worker, /tx\.update\(automationSnap\.ref, \{[^}]*enabled:\s*false/);
});
