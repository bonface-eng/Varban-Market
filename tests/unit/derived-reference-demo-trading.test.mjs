import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("eight-domain reference numbers are returned from persisted proposals and rehydrated after refresh", async () => {
  const readiness = await read("../../src/app/api/admin/derived-live/readiness/route.ts");
  const page = await read("../../src/app/admin/derived-live/page.tsx");
  assert.match(readiness, /evidenceRef: proposal\.evidenceRef \|\| null/);
  assert.match(readiness, /modelProposalSnap/);
  assert.match(readiness, /treasuryProposalSnap/);
  assert.match(readiness, /evidenceRef: control\.modelValidation\?\.evidenceRef \|\| modelProposalSnap\.data\(\)\?\.evidenceRef/);
  assert.match(readiness, /evidenceRef: control\.treasury\?\.evidenceRef \|\| treasuryProposalSnap\.data\(\)\?\.evidenceRef/);
  assert.match(page, /status\.evidence\?\.\[key\]\?\.evidenceRef/);
  assert.match(page, /status\.modelValidation\?\.evidenceRef/);
  assert.match(page, /status\.treasury\?\.evidenceRef/);
});

test("Derived demo settlement has both per-account and bounded worker queue index shapes", async () => {
  const indexes = JSON.parse(await read("../../firestore.indexes.json"));
  const worker = await read("../../src/app/lib/server/derived-service.ts");
  const workflow = await read("../../.github/workflows/deploy-firestore-indexes.yml");
  const queueIndexes = indexes.indexes.filter((index) => index.collectionGroup === "derivedDemoSettlementQueue");
  const fields = queueIndexes.map((index) => index.fields.map((field) => field.fieldPath).join(","));
  assert.ok(fields.includes("state,dueAt,__name__"));
  assert.ok(fields.includes("uid,symbol,state,dueAt,__name__"));
  assert.match(worker, /where\("uid", "==", uid\)/);
  assert.match(worker, /where\("dueAt", "<=", now\)/);
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /firebase deploy --only firestore:indexes/);
  assert.match(workflow, /DEPLOY_FIRESTORE_INDEXES/);
});

test("standard market data supports server-only Finnhub reference quotes for non-crypto demo markets", async () => {
  const route = await read("../../src/app/api/market-data/route.ts");
  assert.match(route, /FINNHUB_API_KEY/);
  assert.match(route, /finnhub\.io\/api\/v1\/quote/);
  assert.match(route, /OANDA:/);
  assert.match(route, /timestamp: timestamp \* 1000/);
});

test("standard demo ticket explains when missing market quotes prevent execution", async () => {
  const ticket = await read("../../src/components/terminal/ExecutionTicket.tsx");
  assert.match(ticket, /const feedReady = \(!!p && Number\.isFinite\(p\.mid\) && p\.mid > 0\) \|\| \(isLive && !isDerivedMarket && houseQuoteFresh\)/);
  assert.match(ticket, /Waiting for market data relay/);
  assert.match(ticket, /if \(!canExecuteSide\(selectedSide\)\) return/);
});
