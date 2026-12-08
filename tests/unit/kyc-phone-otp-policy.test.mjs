import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");

test("phone OTP is not a profile-completion or KYC prerequisite", () => {
  const profile = read("src/app/lib/profile-completion.ts");
  const kyc = read("src/components/account/KycTab.tsx");
  assert.equal(profile.includes("phoneVerified"), false);
  assert.equal(kyc.includes("getProfileGaps"), false);
  assert.equal(kyc.includes("const docsOk = uploads.front.status === 'done'"), true);
  assert.equal(kyc.includes("const selfieOk = uploads.selfie.status === 'done'"), true);
});

test("KYC approval requires valid identity evidence, not a complete profile", () => {
  const route = read("src/app/api/admin/kyc/review/route.ts");
  const panel = read("src/components/admin/KycReviewPanel.tsx");
  assert.equal(route.includes("getProfileGaps"), false);
  assert.equal(route.includes("KYC_PROFILE_INCOMPLETE"), false);
  assert.equal(route.includes("supportedDocument"), true);
  assert.equal(route.includes("submission.storageKey"), true);
  assert.equal(route.includes("submission.selfieKey"), true);
  assert.equal(route.includes("submission.backKey"), true);
  assert.equal(panel.includes('if (gaps.length) approveBlockers.push("the profile is incomplete")'), false);
});

test("admin controls phone OTP and public registration policy exposes only the boolean", () => {
  const page = read("src/app/admin/settings/page.tsx");
  const adminRoute = read("src/app/api/admin/platform-settings/route.ts");
  const publicRoute = read("src/app/api/public/registration-policy/route.ts");
  const registration = read("src/app/register/RegisterClient.tsx");
  assert.equal(page.includes("Require phone OTP at registration"), true);
  assert.equal(adminRoute.includes("typeof body.phoneOtpRequired === \"boolean\""), true);
  assert.equal(publicRoute.includes("phoneOtpRequired: data.phoneOtpRequired === true"), true);
  assert.equal(registration.includes("fetch(\"/api/public/registration-policy\""), true);
  assert.equal(registration.includes("if (phoneOtpRequired)"), true);
  assert.equal(registration.includes("+\" + formData.dialCode.replace"), true);
  assert.equal(publicRoute.includes("authToken"), false);
});
