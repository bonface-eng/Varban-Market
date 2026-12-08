import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("manual signup detects duplicate Supabase users and points them to sign-in or recovery", async () => {
  const registration = await read("../../src/app/register/RegisterClient.tsx");
  assert.match(registration, /supabase\.auth\.signUp/);
  assert.match(registration, /data\.user\.identities\?\.length === 0/);
  assert.match(registration, /An account with this email already exists/);
  assert.match(registration, /supabase\.auth\.resend/);
  assert.doesNotMatch(registration, /firebase\/auth|createUserWithEmailAndPassword|signInWithEmailAndPassword/);
});

test("Supabase auth trigger owns idempotent profile creation", async () => {
  const registration = await read("../../src/app/register/RegisterClient.tsx");
  const migration = await read("../../db/migrations/20261208_002_supabase_auth_profiles.sql");
  assert.match(registration, /supabase\.auth\.signUp/);
  assert.match(migration, /AFTER INSERT ON auth\.users/);
  assert.match(migration, /ON CONFLICT \(id\) DO NOTHING/);
  assert.doesNotMatch(registration, /setDoc\(doc\(db, "users"/);
});
