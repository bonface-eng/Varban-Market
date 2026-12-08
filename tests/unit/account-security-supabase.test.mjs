import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("security session inventory uses verified Supabase identity and owner-scoped RLS queries", () => {
  const route = read("src/app/api/account/security/sessions/route.ts");
  const migration = read("db/migrations/20261208_003_account_security.sql");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /createUserServerClient\(user\.idToken\)/);
  assert.match(route, /from\("security_device_sessions"\)/);
  assert.match(route, /eq\("user_id", user\.uid\)/);
  assert.match(route, /removedRecordOnly: true/);
  assert.doesNotMatch(route, /firebase-admin|firestore/i);
  assert.match(migration, /security_device_sessions ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /Users manage own device inventory/);
});

test("security question answers remain server-only salted hashes and recovery no longer uses Firestore", () => {
  const route = read("src/app/api/account/security/questions/route.ts");
  const recovery = read("src/app/api/auth/security-recovery/route.ts");
  const migration = read("db/migrations/20261208_003_account_security.sql");
  assert.match(route, /scryptSync/);
  assert.match(route, /createAdminClient\(\)/);
  assert.match(route, /eq\("user_id", user\.uid\)/);
  assert.match(route, /questions: entries\.map/);
  assert.match(route, /questions: entries\.map\(\(entry: any\) => entry\.questionId\)/);
  assert.doesNotMatch(route, /NextResponse\.json\(\{\s*entries\s*[,}]/);
  assert.match(recovery, /consume_security_recovery_attempts/);
  assert.match(recovery, /security_question_sets/);
  assert.doesNotMatch(recovery, /firebase-admin|firestore/i);
  assert.match(migration, /REVOKE ALL ON public\.security_question_sets FROM anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.consume_security_recovery_attempts\(text\[\]\) TO service_role/);
});

test("account security profile, browser preferences, and phone OTP records use Supabase", () => {
  const securityTab = read("src/components/account/SecurityTab.tsx");
  const preferences = read("src/components/account/PermissionsTab.tsx");
  const profileRoute = read("src/app/api/account/security/profile/route.ts");
  const prefRoute = read("src/app/api/account/security/preferences/route.ts");
  const otpSend = read("src/app/api/auth/otp/send/route.ts");
  const otpVerify = read("src/app/api/auth/otp/verify/route.ts");
  assert.match(securityTab, /api\/account\/security\/profile/);
  assert.match(preferences, /api\/account\/security\/preferences/);
  assert.match(profileRoute, /from\("profiles"\)/);
  assert.match(prefRoute, /security_device_preferences/);
  assert.match(otpSend, /account_phone_otp/);
  assert.match(otpVerify, /timingSafeEqual/);
  for (const source of [securityTab, preferences, profileRoute, prefRoute, otpSend, otpVerify]) assert.doesNotMatch(source, /firebase-admin|firebase\/firestore/);
});

test("account profile API verifies ownership, creates missing records, and validates profile updates", () => {
  const route = read("src/app/api/account/profile/route.ts");
  const component = read("src/components/account/ProfileTab.tsx");
  const migration = read("db/migrations/20261208_003_account_security.sql");
  assert.match(route, /export async function GET/);
  assert.match(route, /export async function PATCH/);
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /eq\("id", uid\)/);
  assert.match(route, /from\("profiles"\)\.upsert/);
  assert.match(route, /age < MIN_AGE_YEARS/);
  assert.match(route, /phone_verified: false/);
  assert.match(component, /\/api\/account\/profile/);
  assert.doesNotMatch(component, /firebase\/firestore|useFirestore/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS profile_data jsonb/);
});

test("walkthrough popup and persistence code are removed while legacy browser flags are cleaned", async () => {
  const cleanup = read("src/components/layout/ClientStorageCleanup.tsx");
  const rootLayout = read("src/app/layout.tsx");
  assert.match(cleanup, /localStorage/);
  assert.match(cleanup, /sessionStorage/);
  assert.match(cleanup, /tutorial\|walkthrough/);
  assert.match(rootLayout, /<ClientStorageCleanup\s*\/>/);
});

test("Supabase auth verification does not require the privileged database key", () => {
  const verifier = read("src/app/lib/server/verify-admin.ts");
  assert.match(verifier, /getSupabasePublicConfig/);
  assert.match(verifier, /createSupabaseClient\(url, publishableKey/);
  assert.doesNotMatch(verifier.slice(verifier.indexOf("export async function verifyUser"), verifier.indexOf("recordRejectedAdminAccess")), /createAdminClient/);
});
