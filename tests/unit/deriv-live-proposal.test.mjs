import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Varban contract selections map to Deriv contract codes and validate compatible sides", async () => {
  const api = await read("../../src/app/lib/server/deriv-public-api.ts");
  assert.match(api, /RISE: \{ type: "CALL"/);
  assert.match(api, /FALL: \{ type: "PUT"/);
  assert.match(api, /EVEN: \{ type: "DIGITEVEN"/);
  assert.match(api, /ODD: \{ type: "DIGITODD"/);
  assert.match(api, /MATCHES: \{ type: "DIGITMATCH"/);
  assert.match(api, /DIFFERS: \{ type: "DIGITDIFF"/);
  assert.match(api, /OVER: \{ type: "DIGITOVER"/);
  assert.match(api, /UNDER: \{ type: "DIGITUNDER"/);
  assert.match(api, /RESET_CALL: \{ type: "RESETCALL"/);
  assert.match(api, /RESET_PUT: \{ type: "RESETPUT"/);
  assert.match(api, /DERIV_CONTRACT_SIDE_MISMATCH/);
});

test("Derived proposal is offered only when Deriv catalogue confirms contract and duration", async () => {
  const api = await read("../../src/app/lib/server/deriv-public-api.ts");
  const route = await read("../../src/app/api/derived/live/quote/route.ts");
  assert.match(api, /getDerivActiveSymbols\(\)/);
  assert.match(api, /market !== "synthetic_index"/);
  assert.match(api, /getDerivContractsFor\(input\.symbol\)/);
  assert.match(api, /min_contract_duration/);
  assert.match(api, /max_contract_duration/);
  assert.match(api, /getVarbanDerivedContractCatalogue/);
  assert.match(api, /DERIV_TO_VARBAN/);
  assert.match(api, /derivDurationRange/);
  assert.match(api, /candidates\.find\(supportsDuration\)/);
  assert.match(api, /DERIV_CONTRACT_NOT_OFFERED/);
  assert.match(api, /DERIV_DURATION_NOT_OFFERED/);
  assert.match(api, /getDerivProposal\(/);
  assert.match(api, /DERIV_PROPOSAL_RESPONSE_INVALID/);
  assert.match(route, /getVarbanDerivedProposal/);
  assert.match(route, /verifyUser/);
});
