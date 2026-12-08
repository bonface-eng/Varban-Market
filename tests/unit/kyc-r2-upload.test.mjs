import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const login = readFileSync("src/app/login/page.tsx", "utf8");
const registration = readFileSync("src/app/register/RegisterClient.tsx", "utf8");
const kyc = readFileSync("src/components/account/KycTab.tsx", "utf8");
const uploadRoute = readFileSync("src/app/api/storage/presigned-url/route.ts", "utf8");
const kycUploadRoute = readFileSync("src/app/api/storage/upload/route.ts", "utf8");
const profileImageRoute = readFileSync("src/app/api/storage/profile-image/route.ts", "utf8");
const r2Service = readFileSync("src/app/lib/r2-service.ts", "utf8");
const profileDropdown = readFileSync("src/components/layout/ProfileDropdown.tsx", "utf8");
const healthRoute = readFileSync("src/app/api/storage/health/route.ts", "utf8");
const rules = readFileSync("firestore.rules", "utf8");
const review = readFileSync("src/components/admin/KycReviewPanel.tsx", "utf8");

test("phone sign-in option, OTP form and phone icon are not rendered", () => {
  assert.doesNotMatch(login, /Use Phone|registeredPhone|<Smartphone/);
  assert.match(login, /signInWithPassword/);
  assert.match(login, /handleGoogleSignIn/);
});

test("registration collects phone details and blocks when required Supabase phone verification is unavailable", () => {
  assert.doesNotMatch(registration, /getElementById\('phone-input'\)/);
  assert.match(registration, /id="phone-input"/);
  assert.match(registration, /phoneOtpRequired/);
  assert.match(registration, /Supabase phone verification is not configured/);
  assert.doesNotMatch(registration, /api\/auth\/otp\/send/);
});

test("KYC documents and selfie upload through an authenticated same-origin R2 API", () => {
  assert.match(kyc, /fetch\('\/api\/storage\/upload'/);
  assert.match(kyc, /Authorization: `Bearer \${token}`/);
  assert.match(kyc, /form\.append\('file', f, f\.name\)/);
  assert.match(kyc, /setUpload\(slot, \{ status: 'done', key: result\.key, name: f\.name/);
  assert.match(kyc, /setUpload\(slot, \{ status: 'error'/);
  assert.match(kyc, /uploads\.front\.status === 'done'/);
  assert.match(kyc, /uploads\.selfie\.status === 'done'/);
});

test("KYC upload API authenticates, validates multipart file size/type and scopes storage to UID", () => {
  assert.match(kycUploadRoute, /await verifyUser\(req\)/);
  assert.match(kycUploadRoute, /form\.get\("file"\)/);
  assert.match(kycUploadRoute, /file\.size > maxBytes/);
  assert.match(kycUploadRoute, /EXT\[file\.type\]/);
  assert.match(kycUploadRoute, /users\/\$\{uid\}\/kyc\//);
  assert.match(kycUploadRoute, /new PutObjectCommand/);
});

test("presigned upload API authenticates first, validates file type and size, and scopes keys to UID", () => {
  assert.match(uploadRoute, /await verifyUser\(req\)/);
  assert.match(uploadRoute, /purpose !== "kyc" && purpose !== "profile"/);
  assert.match(uploadRoute, /"image\/jpeg"/);
  assert.match(uploadRoute, /"image\/png"/);
  assert.match(uploadRoute, /"image\/webp"/);
  assert.match(uploadRoute, /"application\/pdf"/);
  assert.match(uploadRoute, /fileSize > MAX_BYTES/);
  assert.match(uploadRoute, /users\/\$\{uid\}\/\$\{folder\}\//);
  assert.match(uploadRoute, /signableHeaders: new Set\(\["content-type", "content-length"\]\)/);
});

test("Cloudflare R2 diagnostic performs disposable PUT, GET/read-back and DELETE under admin auth", () => {
  assert.match(healthRoute, /await verifyAdmin\(req\)/);
  assert.match(healthRoute, /new PutObjectCommand/);
  assert.match(healthRoute, /new GetObjectCommand/);
  assert.match(healthRoute, /new DeleteObjectCommand/);
  assert.match(healthRoute, /system\/health-check\//);
  assert.match(healthRoute, /finally/);
});

test("Firestore KYC submissions are owner-scoped and admin-only to update or delete", () => {
  const block = rules.slice(rules.indexOf("match /kyc_submissions/{submissionId}"), rules.indexOf("// Automation entitlements"));
  assert.match(block, /allow create: if isOwner\(userId\)/);
  assert.match(block, /storageKey\.matches\('users\/' \+ userId \+ '\/kyc\/\.\*'\)/);
  assert.match(block, /selfieKey.*matches\('users\/' \+ userId \+ '\/kyc\/\.\*'\)/);
  assert.match(block, /allow update, delete: if isAdmin\(\)/);
});

test("admin KYC review loads private R2 objects through protected same-origin storage APIs", () => {
  assert.match(review, /useStoredObject/);
  assert.match(review, /storageKey/);
  assert.match(review, /selfieKey/);
  assert.match(review, /backKey/);
});

test("KYC submission is committed atomically by an authenticated server route", () => {
  const submitRoute = readFileSync("src/app/api/kyc/submit/route.ts", "utf8");
  assert.match(kyc, /fetch\('\/api\/kyc\/submit'/);
  assert.doesNotMatch(kyc, /await addDoc\(|await updateDoc\(/);
  assert.match(submitRoute, /await verifyUser\(req\)/);
  assert.match(submitRoute, /db\.runTransaction/);
  assert.match(submitRoute, /status\.verificationStatus/);
  assert.match(submitRoute, /currentStatus !== "Not Verified" && currentStatus !== "Rejected"/);
  assert.match(submitRoute, /users\/\$\{uid\}\/kyc\//);
});

test("KYC uses a blink-free MediaPipe head-movement challenge and keeps the compliance review gate", () => {
  const live = readFileSync("src/components/account/LivenessCapture.tsx", "utf8");
  const submitRoute = readFileSync("src/app/api/kyc/submit/route.ts", "utf8");
  const adminRoute = readFileSync("src/app/api/admin/kyc/review/route.ts", "utf8");
  const adminPanel = readFileSync("src/components/admin/KycReviewPanel.tsx", "utf8");
  assert.match(live, /tasks-vision/);
  assert.match(live, /FaceLandmarker/);
  assert.match(live, /turn_first_side/);
  assert.match(live, /turn_opposite_side/);
  assert.match(live, /return_center/);
  assert.match(live, /challengeCompleted: actions.length === 4/);
  assert.doesNotMatch(live, /blinkOnce|EAR_OPEN|blinkDone/);
  assert.doesNotMatch(live, /onPickFile|uploadSelfieInstead|skippedLivenessNote/);
  assert.match(kyc, /faceCheck\?\.challengeCompleted === true/);
  assert.match(submitRoute, /mediaPipeLiveCheckPassed/);
  assert.match(submitRoute, /faceCheck\.challengeCompleted === true/);
  assert.match(adminRoute, /mediaPipeLivenessPassed/);
  assert.match(adminPanel, /hasCompletedLiveness/);
  assert.match(adminPanel, /MediaPipe movement challenge/);
});

test("admin must compare the ID photo with the selfie before approving KYC", () => {
  const panel = readFileSync("src/components/admin/KycReviewPanel.tsx", "utf8");
  const route = readFileSync("src/app/api/admin/kyc/review/route.ts", "utf8");
  assert.match(panel, /face comparison has not been completed/);
  assert.match(panel, /cmp\?\.verdict === "mismatch"/);
  assert.match(route, /action === "approve" && !faceCheck/);
  assert.match(route, /action === "approve" && faceCheck\?\.verdict === "mismatch"/);
  assert.match(route, /KYC_LIVENESS_INCOMPLETE/);
  assert.match(route, /live\?\.blinkSeen === true/);
  assert.match(panel, /applicant did not complete the live selfie challenge/);
});


test("KYC form and uploaded-document progress is saved to an authenticated server draft and restored", () => {
  const draftRoute = readFileSync("src/app/api/kyc/draft/route.ts", "utf8");
  assert.match(kyc, /fetch\('\/api\/kyc\/draft'/);
  assert.match(kyc, /method: 'PUT'/);
  assert.match(kyc, /documentCountry: country/);
  assert.match(kyc, /documentNumber/);
  assert.match(kyc, /storageKey: uploads\.front\.key/);
  assert.match(kyc, /selfieKey: uploads\.selfie\.key/);
  assert.match(kyc, /setUploads\(\{ front: restore/);
  assert.match(kyc, /Progress saved/);
  assert.match(draftRoute, /await verifyUser\(req\)/);
  assert.match(draftRoute, /kyc_drafts/);
  assert.match(draftRoute, /tx\.set\(draftRef/);
  assert.match(draftRoute, /users\/\$\{uid\}\/kyc\//);
  assert.match(draftRoute, /KYC_STATUS_NOT_ELIGIBLE/);
  assert.match(draftRoute, /Cache-Control.*no-store/);
});

test("KYC draft is removed atomically when the application is submitted", () => {
  const submitRoute = readFileSync("src/app/api/kyc/submit/route.ts", "utf8");
  assert.match(submitRoute, /kyc_drafts/);
  assert.match(submitRoute, /tx\.delete\(draftRef\)/);
});


test("Google and email registration require one explicit legal consent checkbox", () => {
  const consent = readFileSync("src/components/registration/RegistrationTermsConsent.tsx", "utf8");
  const acceptRoute = readFileSync("src/app/api/account/terms/accept/route.ts", "utf8");
  const firestoreRules = readFileSync("firestore.rules", "utf8");
  assert.match(registration, /RegistrationTermsConsent/);
  assert.match(registration, /!termsAccepted/);
  assert.match(registration, /legal_acceptance:/);
  assert.match(registration, /CURRENT_TERMS_VERSION/);
  assert.match(consent, /type="checkbox"/);
  assert.match(consent, /href="\/terms"/);
  assert.equal((consent.match(/<Link /g) || []).length, 1);
  assert.doesNotMatch(consent, /iframe|readerExpanded|markReadAtEnd/);
  assert.match(acceptRoute, /await verifyUser\(req,\s*\{\s*allowUnverified:\s*true\s*\}\)/);
  assert.match(acceptRoute, /body\?\.accepted !== true/);
  assert.match(acceptRoute, /documentsAccepted: ACCEPTED_DOCUMENTS/);
  assert.match(acceptRoute, /acceptedByUid: uid/);
  assert.match(acceptRoute, /legalAcceptance/);
  assert.match(firestoreRules, /hasAcceptedRegistrationTerms/);
  assert.match(firestoreRules, /documentsAccepted/);
});

test("account owner can disable phone verification only through authenticated server endpoint", () => {
  const component = readFileSync("src/components/account/PhoneVerification.tsx", "utf8");
  const route = readFileSync("src/app/api/account/phone-verification/disable/route.ts", "utf8");
  assert.match(component, /Disable verification/);
  assert.match(component, /api\/account\/phone-verification\/disable/);
  assert.match(route, /await verifyUser\(req\)/);
  assert.match(route, /phone_verified: false/);
  assert.match(route, /phone_verification_disabled_at/);
  assert.match(route, /account_phone_otp/);
  assert.doesNotMatch(route, /firebase-admin|firestore/i);
});


test("profile photos and KYC documents share the same private R2 bucket", () => {
  assert.match(kycUploadRoute, /Bucket: R2_BUCKET_NAME/);
  assert.doesNotMatch(kycUploadRoute, /R2_PROFILE_BUCKET_NAME|R2_PROFILE_CONFIGURED|R2_PROFILE_PUBLIC_URL/);
  assert.match(kycUploadRoute, /users\/\$\{uid\}\/kyc\//);
  assert.match(kycUploadRoute, /users\/\$\{uid\}\/profile\//);
  assert.match(kycUploadRoute, /CacheControl: "private, no-store"/);
  assert.doesNotMatch(r2Service, /R2_PROFILE_BUCKET_NAME|R2_PROFILE_PUBLIC_URL|R2_PROFILE_CONFIGURED/);
  assert.match(profileImageRoute, /await verifyUser\(req\)/);
  assert.match(profileImageRoute, /users\/\$\{uid\}\/profile\//);
  assert.match(profileImageRoute, /GetObjectCommand/);
  assert.match(profileImageRoute, /private, no-store/);
  assert.match(profileDropdown, /Authorization: "Bearer " \+ token/);
  assert.match(profileDropdown, /URL\.createObjectURL/);
});
