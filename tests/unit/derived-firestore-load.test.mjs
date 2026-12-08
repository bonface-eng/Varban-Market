import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Derived market feed does not write a Firestore document for each tick or poll", async () => {
  const feed = await read("../../src/app/lib/synthetic/use-synthetic-feed.ts");
  assert.match(feed, /archivedChunks/);
  assert.match(feed, /ordered\.length !== 100/);
  assert.match(feed, /derived_tick_chunk/);
  assert.doesNotMatch(feed, /arrayUnion/);
  assert.match(feed, /once per complete 100-tick chunk/);
});

test("Synthetic tick polling wakes bounded server settlement without direct Firestore writes", async () => {
  const route = await read("../../src/app/api/synthetic/ticks/route.ts");
  const service = await read("../../src/app/lib/server/derived-service.ts");
  assert.match(route, /getPriceRange/);
  assert.match(route, /settleDueDerivedContracts\(user\.uid, symbol, SECRET, currentTick, 30\)/);
  assert.doesNotMatch(route, /getAdminFirestore|\.collection\(|\.set\(|\.update\(/);
  assert.doesNotMatch(service, /collectionGroup\(["']positions/);
  assert.match(service, /userRef\.collection\(["']positions/);
  assert.match(service, /limit\(100\)/);
});

test("Automation signal evaluation happens locally before Firestore transaction work", async () => {
  const engine = await read("../../src/app/lib/automations/use-automation-engine.ts");
  const signalIndex = engine.indexOf("const signal = evaluateAutomation");
  const transactionIndex = engine.indexOf("runTransaction(db");
  assert.ok(signalIndex >= 0 && transactionIndex > signalIndex);
  assert.match(engine, /if \(!signal\)/);
  assert.match(engine, /if \(automation\.lastSignal === signal\) continue/);
  assert.match(engine, /Price evaluation is local/);
});
