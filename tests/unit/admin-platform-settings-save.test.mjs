import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("platform settings use masked Firestore upserts and keep audit in the atomic commit", () => {
  const source = readFileSync("src/app/lib/server/firestore-admin-rest.ts", "utf8");
  const start = source.indexOf("export async function commitPlatformSettings(");
  const end = source.indexOf("export async function commitMarketControlChange", start);
  assert.ok(start >= 0 && end > start, "platform settings commit helper exists");
  const helper = source.slice(start, end);
  assert.match(helper, /updateMask: \{ fieldPaths: Object\.keys\(data\) \}/);
  assert.match(helper, /updateMask: \{ fieldPaths: \["maintenanceMode"\] \}/);
  assert.match(helper, /PLATFORM_SETTINGS_UPDATED/);
  assert.match(helper, /projectBase \+ ":commit"/);
  assert.doesNotMatch(helper, /currentDocument: \{ exists: Boolean\(/);
  assert.doesNotMatch(helper, /getAdminDocument\("settings\/(platform|market_controls)"\)/);
});
