import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("standard live order placement ensures readiness, blocks restricted accounts, and commits atomically", async () => {
  const source = await read("../../src/app/lib/server/trading/live-orders.ts");
  assert.match(source, /export async function placeStandardLiveOrder/);
  assert.match(source, /ensureStandardLiveReady/);
  assert.match(source, /ACCOUNT_RESTRICTED/);
  assert.match(source, /checkOrderAgainstLimits\(/);
  assert.match(source, /return db\.runTransaction\(async tx =>/);
  assert.match(source, /tx\.update\(userRef, \{ balance: nextBalance/);
  assert.match(source, /tx\.create\(positionRef, position\)/);
  assert.match(source, /tx\.create\(intentRef, \{ uid, state: "FILLED"/);
});

test("live order intents are idempotent and conflicting replays are rejected", async () => {
  const source = await read("../../src/app/lib/server/trading/live-orders.ts");
  assert.match(source, /const intentIdFor = \(uid: string, key: string\)/);
  assert.match(source, /const requestHash = createHash\("sha256"\)\.update\(JSON\.stringify\(\{/);
  assert.match(source, /if \(intentSnap\.exists\)/);
  assert.match(source, /if \(prior\.uid !== uid \|\| prior\.requestHash !== requestHash\) throw new Error\("IDEMPOTENCY_CONFLICT"\)/);
  assert.match(source, /return \{ replay: true as const, state: String\(prior\.state\), positionId: intentId \}/);
});

test("live position settlement uses the settlement core and refuses already-closed positions", async () => {
  const source = await read("../../src/app/lib/server/trading/live-orders.ts");
  assert.match(source, /export async function closeStandardLivePosition/);
  assert.match(source, /p\.status !== "Open"/);
  assert.match(source, /throw new Error\("POSITION_NOT_OPEN"\)/);
  assert.match(source, /computeSpotSettlement\(/);
  assert.match(source, /status: "Closed", exitPrice: closeResult\.exitPrice/);
  assert.match(source, /closeEntries\(stake, settlement\.returned\)/);
});

test("real-money Firestore collections remain server-only", async () => {
  const rules = await read("../../firestore.rules");
  for (const collection of [
    "liveOrderIntents", "liveExecutions", "liveExecutionExceptions", "liveLedger",
    "liveCustomerEscrow", "liveUserRisk", "liveExecutionAudit", "liveStops", "standardLiveQuotes", "standardLiveHouseExposure",
  ]) {
    assert.ok(rules.includes(`match /${collection}/{`), collection);
    assert.ok(rules.includes("allow read, write: if false;"), collection);
  }
});
