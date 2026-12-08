import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const Module = require("node:module");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, isMain, options) {
  if (request.startsWith("@/")) request = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src", request.slice(2));
  return originalResolve.call(this, request, parent, isMain, options);
};
require.extensions[".ts"] = (mod, filename) => {
  const source = require("node:fs").readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    esModuleInterop: true, moduleResolution: ts.ModuleResolutionKind.NodeJs,
  }}).outputText;
  mod._compile(compiled, filename);
};
const { VSMI_PROFILES, stepVSMI, getVSMISeedCommitment } = require("../../src/app/lib/vsmi/model.ts");
const secret = "unit-test-only-vsmi-secret-material-32-bytes";

test("VSMI profiles are first-party symbols with distinct target variance", () => {
  assert.deepEqual(Object.keys(VSMI_PROFILES).sort(), [
    "VSMI-10", "VSMI-100", "VSMI-25", "VSMI-50", "VSMI-75",
  ]);
  assert.ok(Math.abs(VSMI_PROFILES["VSMI-10"].theta - 0.01) < 1e-12);
  assert.ok(Math.abs(VSMI_PROFILES["VSMI-100"].theta - 1) < 1e-12);
});

test("the same VSMI state and tick produce the same HMAC-derived output", () => {
  const config = VSMI_PROFILES["VSMI-50"];
  const previous = { tick: 1_800_000_000, price: 1_000, variance: config.theta, regime: 1, jumpIntensity: 18, integrityHash: "a".repeat(64) };
  const first = stepVSMI(secret, config, previous, previous.tick + 1);
  const second = stepVSMI(secret, config, previous, previous.tick + 1);
  assert.deepEqual(first, second);
  assert.equal(first.source, "VARBAN_VSMI");
  assert.equal(first.modelVersion, "VSMI-RSJ-1.0");
  assert.ok(first.regime >= 0 && first.regime <= 2);
  assert.ok(first.jumpIntensity >= 0);
  assert.ok(first.price > 0);
  assert.ok(first.variance !== undefined && first.variance >= 0);
  assert.equal(first.previousHash, "a".repeat(64));
  assert.match(first.integrityHash, /^[a-f0-9]{64}$/);
});

test("different VSMI profiles do not share a symbol or seed commitment", () => {
  const epoch = 650;
  assert.notEqual(
    getVSMISeedCommitment(secret, "VSMI-10", epoch),
    getVSMISeedCommitment(secret, "VSMI-25", epoch),
  );
});

test("invalid secrets and non-monotonic tick sequence are rejected", () => {
  const config = VSMI_PROFILES["VSMI-10"];
  const previous = { tick: 10, price: 1_000, variance: config.theta, regime: 1, jumpIntensity: 18, integrityHash: "a".repeat(64) };
  assert.throws(() => stepVSMI("short", config, previous, 11), /VSMI_ENGINE_SECRET/);
  assert.throws(() => stepVSMI(secret, config, previous, 10), /tick sequence/);
});

test("VSMI persistence uses Supabase RPCs and its SQL migration enforces append-only ticks", () => {
  const fs = require("node:fs");
  const engine = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/app/lib/server/vsmi-engine.ts"), "utf8");
  const migration = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../db/migrations/20261208_001_vsmi_engine_supabase.sql"), "utf8");
  assert.ok(engine.includes("@/lib/supabase/admin"));
  assert.ok(engine.includes('rpc("vsmi_bootstrap_state"'));
  assert.ok(engine.includes('rpc("vsmi_commit_ticks"'));
  assert.doesNotMatch(engine, /@neondatabase|DATABASE_URL/);
  assert.match(engine, /vsmi_market_state/);
  assert.doesNotMatch(engine, /firebase-admin|Firestore|Deriv/i);
  assert.ok(migration.includes("PRIMARY KEY (symbol, tick)"));
  assert.ok(migration.includes("BEFORE UPDATE OR DELETE ON public.vsmi_ticks"));
  assert.ok(migration.includes("VARBAN_VSMI"));
  assert.ok(migration.includes("ENABLE ROW LEVEL SECURITY"));
  assert.ok(migration.includes("TO service_role"));
});

test("RSJ regime mix is normalized and has self-exciting jump controls", () => {
  const config = VSMI_PROFILES["VSMI-50"];
  const weightedVariance =
    0.5 * config.regimes[0].varianceMultiplier +
    0.35 * config.regimes[1].varianceMultiplier +
    0.15 * config.regimes[2].varianceMultiplier;
  assert.ok(Math.abs(weightedVariance - 1) < 1e-9);
  assert.equal(config.regimes[0].name, "CALM");
  assert.equal(config.regimes[1].name, "NORMAL");
  assert.equal(config.regimes[2].name, "STRESS");
  assert.ok(config.jumpDecayPerYear > 0);
  assert.ok(config.jumpExcitationPerEvent > 0);
  assert.ok(config.jumpExcitationPerEvent / config.jumpDecayPerYear < 1);
  assert.equal(config.regimes[2].jumpIntensity, 60);
});
