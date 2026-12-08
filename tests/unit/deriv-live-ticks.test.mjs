import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("real Derived tick route returns Deriv history only and never synthetic-engine prices", async () => {
  const route = await read("../../src/app/api/derived/live/ticks/route.ts");
  assert.match(route, /getDerivTickHistory/);
  assert.match(route, /source: "DERIV"/);
  assert.doesNotMatch(route, /getPriceAtTick|SYNTHETIC_ENGINE_SECRET|DEFAULT_SYNTHETIC_CONFIGS/);
  assert.match(route, /count > 1000/);
  const hook = await read("../../src/app/lib/synthetic/use-synthetic-feed.ts");
  assert.match(hook, /wss:\/\/api\.derivws\.com\/trading\/v1\/options\/ws\/public/);
  assert.match(hook, /ticks: symbol, subscribe: 1/);
  assert.match(hook, /forget: subscriptionId/);
});
