import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("server API authentication requires verified email by default", async () => {
  const helper = await read("../../src/app/lib/server/verify-admin.ts");
  assert.match(helper, /options:\s*\{\s*allowUnverified\?:\s*boolean\s*\}\s*=\s*\{\}/);
  assert.match(helper, /if\s*\(!emailVerified\s*&&\s*options\.allowUnverified\s*!==\s*true\)/);
  assert.match(helper, /Verify your email address before using this service/);
});

test("only pre-verification onboarding endpoints accept an unverified Supabase session", async () => {
  const allowed = [
    "../../src/app/api/account/terms/accept/route.ts",
    "../../src/app/api/auth/otp/send/route.ts",
    "../../src/app/api/auth/otp/verify/route.ts",
  ];
  for (const path of allowed) {
    const source = await read(path);
    assert.match(source, /verifyUser\(req,\s*\{\s*allowUnverified:\s*true\s*\}\)/, path);
  }
  const identity = await read("../../src/app/api/account/identity/route.ts");
  assert.match(identity, /await verifyUser\(req\)/);
  assert.doesNotMatch(identity, /allowUnverified/);
});
