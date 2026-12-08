import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const lintSource = readFileSync(new URL("../../scripts/lint-source.mjs", import.meta.url), "utf8");

test("Vercel native lint and typecheck scripts invoke available tooling", () => {
  assert.equal(packageJson.scripts.lint, "node scripts/lint-source.mjs");
  assert.equal(packageJson.scripts.typecheck, "tsc --noEmit");
  assert.match(packageJson.scripts.prebuild, /test:unit.*lint.*typecheck/);
  assert.match(lintSource, /from "typescript"/);
  assert.match(lintSource, /createSourceFile/);
  assert.match(lintSource, /parseDiagnostics/);
  assert.match(lintSource, /merge-conflict markers/);
});
