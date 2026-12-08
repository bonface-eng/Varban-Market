import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const identity = readFileSync("src/app/api/account/identity/route.ts", "utf8");
const referrals = readFileSync("src/app/api/referrals/route.ts", "utf8");
const registration = readFileSync("src/app/register/RegisterClient.tsx", "utf8");
const portal = readFileSync("src/app/client/referral/page.tsx", "utf8");

test("referral codes are resolved by the privileged Supabase identity RPC", () => {
  assert.match(identity, /createAdminClient\(\)\.rpc\("provision_account_identity"/);
  assert.match(identity, /p_user_id: user\.uid/);
  const migration = readFileSync("db/migrations/20261208_002_supabase_auth_profiles.sql", "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.referral_code_index/);
  assert.match(migration, /referrer\.code = upper\(trim\(p_referral_code\)\)/);
  assert.match(migration, /referrer\.user_id::text/);
});

test("Supabase referral attribution is immutable and rejects self-referrals", () => {
  const migration = readFileSync("db/migrations/20261208_002_supabase_auth_profiles.sql", "utf8");
  assert.match(migration, /existing_profile\.referred_by IS NOT NULL/);
  assert.match(migration, /target\.referred_by IS NULL/);
  assert.match(migration, /referrer\.user_id <> p_user_id/);
});

test("Supabase registration retains the invite code for trusted profile provisioning", () => {
  assert.match(registration, /searchParams\.get\('ref'\)/);
  assert.match(registration, /pending_referral_code: formData\.partnerCode\.trim\(\) \|\| null/);
  assert.match(registration, /supabase\.auth\.signUp/);
  const identityRoute = readFileSync("src/app/api/account/identity/route.ts", "utf8");
  assert.match(identityRoute, /provision_account_identity/);
  assert.match(identityRoute, /p_referral_code: requestedCode \|\| null/);
  assert.doesNotMatch(identityRoute, /getAdminFirestore/);
});

test("referral portal provisions the signed-in user's link and loads referrals from private API", () => {
  assert.match(portal, /\/api\/account\/identity/);
  assert.match(portal, /\/api\/referrals/);
  assert.match(portal, /setReferralLink\(identity\.referralUrl/);
  assert.doesNotMatch(portal, /collection\(db, "users"\)/);
  assert.doesNotMatch(portal, /https:\/\/varbanmarkets\.com\/register\?ref=/);
});

test("referral list API only returns minimal profile and verification fields", () => {
  assert.match(referrals, /where\("referredBy", "==", user\.uid\)/);
  assert.match(referrals, /where\("referral\.referredBy", "==", ownerCode\)/);
  assert.match(referrals, /fullName,/);
  assert.match(referrals, /verificationStatus:/);
  assert.doesNotMatch(referrals, /phone:|email:|balance:/);
});
