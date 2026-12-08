import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Standard stop worker is authenticated and runs on the minute schedule", async () => {
  const route = await read("../../src/app/api/cron/trade/stop-out/route.ts");
  const config = await read("../../vercel.json");
  assert.match(route, /if \(!secret\)/);
  assert.match(route, /auth !== `Bearer \$\{secret\}`/);
  assert.match(config, /"path"\s*:\s*"\/api\/cron\/trade\/stop-out"/);
  assert.match(config, /"schedule"\s*:\s*"\* \* \* \* \*"/);
});

test("real Standard stop monitoring is fail-closed until verified and reports worker heartbeat", async () => {
  const orders = await read("../../src/app/lib/server/trading/live-orders.ts");
  const pricing = await read("../../src/app/lib/server/trading/house-liquidity-pricing.ts");
  const readiness = await read("../../src/app/lib/server/trading/execution-readiness.ts");
  assert.match(orders, /collectionGroup\("positions"\).*mode.*REAL/s);
  assert.match(orders, /position\.sl/);
  assert.match(orders, /position\.tp/);
  assert.match(orders, /stopWorkerStatus/);
  assert.match(pricing, /lastHeartbeatAt/);
  assert.match(readiness, /export function evaluateExecutionReadiness/);
});
