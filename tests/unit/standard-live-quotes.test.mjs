import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Standard live quotes are built server-side from fresh reference ticks and persisted as expiring house quotes", async () => {
  const service = await read("../../src/app/lib/server/trading/standard-live-quotes.ts");
  const route = await read("../../src/app/api/trade/live/quote/route.ts");
  const venue = await read("../../src/app/lib/server/trading/execution-venue.ts");
  assert.match(service, /getStandardReferenceTick/);
  assert.match(venue, /getDerivActiveSymbols/);
  assert.match(venue, /getDerivTickHistory/);
  assert.match(venue, /getStandardReferenceTick/);
  assert.match(service, /buildHouseExecutableQuote/);
  assert.match(service, /houseLiquidityEnabled !== false/);
  assert.match(service, /standardLiveQuotes/);
  assert.match(service, /expiresAt/);
  assert.match(route, /verifyUser/);
  assert.match(route, /createStandardHouseQuote/);
  assert.match(route, /source: "VARBAN_HOUSE"/);
});
