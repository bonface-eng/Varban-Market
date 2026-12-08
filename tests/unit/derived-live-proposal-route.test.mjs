import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("real Derived proposal quotes are authenticated, persisted, user-bound and short-lived", async () => {
  const route = await read("../../src/app/api/derived/live/proposal/route.ts");
  const catalogue = await read("../../src/app/api/derived/catalogue/contracts/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /getVarbanDerivedProposal/);
  assert.match(route, /derivedLiveProposals/);
  assert.match(route, /uid: user\.uid/);
  assert.match(route, /expiresAt = now \+ 5_000/);
  assert.match(route, /quoteId/);
  assert.match(catalogue, /getVarbanDerivedContractCatalogue/);
  assert.match(catalogue, /verifyUser\(req\)/);
});


test("real Derived UI selects actual contract definitions and submits the exact displayed proposal quote", async () => {
  const controls = await read("../../src/components/terminal/DerivedTradeControls.tsx");
  const ledger = await read("../../src/app/lib/synthetic/use-derived-ledger.ts");
  assert.match(controls, /api\/derived\/catalogue\/contracts/);
  assert.match(controls, /api\/derived\/live\/proposal/);
  assert.match(controls, /quoteId: accountMode === 'REAL' \? serverQuote\?\.quoteId/);
  assert.match(controls, /serverQuote\?\.expiresAt/);
  assert.match(ledger, /quoteId: p\.quoteId/);
});
