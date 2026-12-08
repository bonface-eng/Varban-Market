import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const identity = readFileSync("src/app/api/account/identity/route.ts", "utf8");
const referrals = readFileSync("src/app/api/referrals/route.ts", "utf8");
const registration = readFileSync("src/app/register/RegisterClient.tsx", "utf8");
const portal = readFileSync("src/app/client/referral/page.tsx", "utf8");

test("referral codes are resolved through a trusted index, not stored as an unverified UID", () => {
  assert.ok(identity.includes("referralCodeIndex/\${attributionCode}"));
  assert.match(identity, /indexSnap\.data\(\)\?\.uid/);
  assert.match(identity, /referredBy:\s*referrerUid/);
  assert.match(identity, /referralCodeUsed:\s*attributionCode/);
});

test("existing referral attribution cannot be overwritten and self-referrals are rejected", () => {
  assert.match(identity, /if \(data\.referredBy\)/);
  assert.match(identity, /referrerUid === user\.uid/);
});

test("email and Google signup submit the URL invite code to server-side identity provisioning", () => {
  assert.match(registration, /searchParams\.get\('ref'\)/);
  assert.match(registration, /JSON\.stringify\(\{ referralCode: formData\.partnerCode \}\)/);
  assert.match(registration, /await authFetch\(auth\.currentUser, "\/api\/account\/identity"/);
  assert.match(registration, /await authFetch\(user, "\/api\/account\/identity"/);
  assert.match(registration, /docSnap\.exists\(\) \? "" : formData\.partnerCode/);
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
