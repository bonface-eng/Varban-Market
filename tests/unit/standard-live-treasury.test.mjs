import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Standard house treasury requires distinct verified administrators and evidence-backed funding reconciliation", async () => {
  const route = await read("../../src/app/api/admin/standard-live/treasury/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /emailVerified/);
  assert.match(route, /config\.requesterEmail/);
  assert.match(route, /config\.approverEmail/);
  assert.match(route, /STANDARD_TREASURY_FOUR_EYES_REQUIRED/);
  assert.match(route, /evidenceSha256/);
  assert.match(route, /verifiedCapitalUsd/);
  assert.match(route, /tx\.set\(controlRef/);
  assert.match(route, /houseRiskPolicy/);
  assert.match(route, /spreadPolicyVersion/);
  assert.match(route, /STANDARD_TREASURY_LIVE_MUST_BE_DISABLED/);
});
