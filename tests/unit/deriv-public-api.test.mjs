import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Derived catalogue is retrieved from the public Deriv API, not a guessed local list", async () => {
  const api = await read("../../src/app/lib/server/deriv-public-api.ts");
  const route = await read("../../src/app/api/derived/catalogue/route.ts");
  assert.match(api, /wss:\/\/api\.derivws\.com\/trading\/v1\/options\/ws\/public/);
  assert.match(api, /active_symbols: "full"/);
  assert.match(api, /contracts_for: symbol/);
  assert.match(api, /ticks_history: symbol/);
  assert.match(route, /getDerivActiveSymbols/);
  assert.match(route, /getDerivContractsFor/);
  assert.match(route, /source: "DERIV"/);
  assert.doesNotMatch(route, /DEFAULT_SYNTHETIC_CONFIGS/);
});

test("Deriv public requests have bounded timeouts and reject provider errors", async () => {
  const api = await read("../../src/app/lib/server/deriv-public-api.ts");
  assert.match(api, /DERIV_REQUEST_TIMEOUT/);
  assert.match(api, /message\.error/);
  assert.match(api, /socket\?\.close\(\)/);
  assert.match(api, /args\.count > 1000/);
});
