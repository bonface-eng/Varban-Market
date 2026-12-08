import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("admin ledger uses a protected, cursor-paginated server query and page-scoped profile reads", async () => {
  const api = await read("../../src/app/api/admin/transactions/route.ts");
  const page = await read("../../src/app/admin/transactions/page.tsx");
  assert.match(api, /verifyAdmin\(req\)/);
  assert.match(api, /PAGE_SIZE = 50/);
  assert.match(api, /limit\(PAGE_SIZE \+ 1\)/);
  assert.match(api, /startAfter\(/);
  assert.match(api, /db\.getAll\(\.\.\.userRefs\)/);
  assert.doesNotMatch(api, /collection\(["']users["']\)\.get\(/);
  assert.doesNotMatch(page, /collectionGroup\(|getDocs\(/);
  assert.match(page, /Load more/);
});

test("withdrawal admin page is server-paginated and does not download every profile", async () => {
  const page = await read("../../src/app/admin/withdrawals/page.tsx");
  const api = await read("../../src/app/api/admin/transactions/route.ts");
  assert.match(api, /WITHDRAWAL_TYPES/);
  assert.match(api, /view === "withdrawals"/);
  assert.match(api, /limit\(PAGE_SIZE \+ 1\)/);
  assert.doesNotMatch(page, /collectionGroup\(|collection\(db, ["']users["']\)|loadProfileMap/);
  assert.match(page, /\/api\/admin\/transactions/);
});

test("deposit review queue is server-paginated and profile reads are page-scoped", async () => {
  const page = await read("../../src/app/admin/deposits/page.tsx");
  const api = await read("../../src/app/api/admin/transactions/route.ts");
  assert.match(api, /DEPOSIT_TYPES/);
  assert.match(api, /view === "deposits"/);
  assert.match(page, /\/api\/admin\/transactions/);
  assert.doesNotMatch(page, /collectionGroup\(|collection\(db, ["']users["']\)|loadProfileMap|getDocs\(/);
});

test("Derived demo contract creation enqueues settlement atomically", async () => {
  const route = await read("../../src/app/api/derived/contracts/route.ts");
  assert.match(route, /derivedDemoSettlementQueue/);
  assert.match(route, /tx\.create\(settlementQueueRef/);
  assert.match(route, /dueAt: finalTick \* market\.tickMs/);
});

test("Derived settlement cron processes a bounded due queue instead of scanning open positions", async () => {
  const route = await read("../../src/app/api/derived/settle/route.ts");
  const service = await read("../../src/app/lib/server/derived-service.ts");
  assert.match(route, /derivedDemoSettlementQueue/);
  assert.match(route, /where\("state", "==", "PENDING"\)/);
  assert.match(route, /where\("dueAt", "<=", now\)/);
  assert.match(route, /limit\(30\)/);
  assert.doesNotMatch(route, /collectionGroup\(["']positions["']\)/);
  assert.match(service, /derivedDemoSettlementQueue/);
  assert.match(service, /state: "SETTLED"/);
  assert.match(service, /Math.min\(30, batchLimit\)/);
});

test("early-closing a demo Derived contract closes its queued task in the same transaction", async () => {
  const route = await read("../../src/app/api/derived/contracts/[contractId]/close/route.ts");
  assert.match(route, /derivedDemoSettlementQueue/);
  assert.match(route, /tx\.get\(settlementQueueRef\)/);
  assert.match(route, /state: "CLOSED_EARLY"/);
});

test("automatic payout cron selects a bounded eligible queue and skips records not yet due", async () => {
  const route = await read("../../src/app/api/cron/withdrawals/auto-dispatch/route.ts");
  const service = await read("../../src/app/lib/server/automatic-withdrawals.ts");
  assert.match(route, /where\("type", "==", "Withdrawal"\)/);
  assert.match(route, /where\("status", "==", "Pending Verification"\)/);
  assert.match(route, /where\("payoutState", "==", "AWAITING_ADMIN_APPROVAL"\)/);
  assert.match(route, /limit\(50\)/);
  assert.match(route, /dueAt > now/);
  assert.match(service, /db\.runTransaction/);
  assert.match(service, /dispatchDueAt/);
  assert.match(service, /payoutState: "DISPATCHING"/);
  assert.match(service, /INITIATION_UNKNOWN/);
});

test("Firestore usage instrumentation logs estimated operations and persists deduplicated alerts", async () => {
  const usage = await read("../../src/app/lib/server/firestore-usage.ts");
  assert.match(usage, /FIRESTORE_USAGE/);
  assert.match(usage, /FIRESTORE_READ_ALERT_THRESHOLD/);
  assert.match(usage, /FIRESTORE_WRITE_ALERT_THRESHOLD/);
  assert.match(usage, /FIRESTORE_USAGE_SPIKE/);
  assert.match(usage, /create\(/);
  const docs = await read("../../docs/FIRESTORE_USAGE_MONITORING.md");
  assert.match(docs, /Cloud Monitoring/);
  assert.match(docs, /estimates/);
});
