import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Resend integration keeps provider credentials server-only and uses a branded sender", () => {
  const mailer = read("../../src/app/lib/server/resend-email.ts");
  assert.match(mailer, /process\.env\.RESEND_API_KEY/);
  assert.match(mailer, /process\.env\.RESEND_FROM_EMAIL/);
  assert.doesNotMatch(mailer, /NEXT_PUBLIC_RESEND/);
  assert.match(mailer, /api\.resend\.com\/emails/);
});

test("Supabase Auth delivers signup verification email from registration and verification screens", () => {
  const signup = read("../../src/app/register/RegisterClient.tsx");
  const verify = read("../../src/app/verify-email/page.tsx");
  assert.match(signup, /supabase\.auth\.resend/);
  assert.match(verify, /supabase\.auth\.resend/);
  assert.match(signup, /emailRedirectTo/);
  assert.doesNotMatch(signup + verify, /api\/auth\/email-verification\/resend/);
});

test("password change OTP is hashed, expires, rate-limited, and updates Supabase Auth", () => {
  const route = read("../../src/app/api/auth/password-otp/route.ts");
  assert.match(route, /EMAIL_OTP_PEPPER/);
  assert.match(route, /10 \* 60_000/);
  assert.match(route, /60_000/);
  assert.match(route, /runTransaction/);
  assert.match(route, /codeHash/);
  assert.match(route, /auth\.admin\.updateUserById/);
  assert.match(route, /auth\.admin\.signOut/);
  assert.doesNotMatch(route, /firebase-admin\/auth|getAuth\(\)/);
});

test("admin email centre requires admin authorization and bounds recipients", () => {
  const route = read("../../src/app/api/admin/email-center/route.ts");
  const page = read("../../src/app/admin/email-center/page.tsx");
  assert.match(route, /verifyAdmin/);
  assert.match(route, /ids.length > 100/);
  assert.match(route, /adminEmailLogs/);
  assert.match(page, /Staff & administrators/);
  assert.match(page, /Clients/);
});
