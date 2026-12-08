import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const login = readFileSync("src/app/login/page.tsx", "utf8");
const register = readFileSync("src/app/register/RegisterClient.tsx", "utf8");
const badgeControl = readFileSync("src/components/layout/RecaptchaBadgeControl.tsx", "utf8");

test("login and registration use the same institutional authentication layout", () => {
  assert.match(login, /Sign in to your account/);
  assert.match(register, /Create your account/);
  assert.match(login, /Continue with Google/);
  assert.match(register, /Continue with Google/);
  assert.match(register, /fill="#4285F4"/);
  assert.match(login, /fill="#4285F4"/);
  assert.match(register, /flex w-full min-w-0 flex-col gap-4 py-3 sm:gap-5/);
  assert.match(login, /forgot-password/);
  assert.match(register, /RegistrationTermsConsent/);
});

test("Google authentication and existing Firebase email flows remain connected", () => {
  assert.match(login, /signInWithPopup\(auth, provider\)/);
  assert.match(login, /signInWithEmailAndPassword\(auth, email\.trim\(\), password\)/);
  assert.match(register, /signInWithPopup\(auth, provider\)/);
  assert.match(register, /createUserWithEmailAndPassword\(auth, formData\.email\.trim\(\), formData\.password\)/);
  assert.match(register, /api\/auth\/email-verification\/resend/);
});

test("reCAPTCHA is temporarily disabled without blocking authentication", () => {
  assert.doesNotMatch(login, /executeRecaptcha|NEXT_PUBLIC_RECAPTCHA_SITE_KEY|grecaptcha/);
  assert.doesNotMatch(register, /executeRecaptcha|NEXT_PUBLIC_RECAPTCHA_SITE_KEY|grecaptcha/);
  assert.match(login, /signInWithEmailAndPassword/);
  assert.match(register, /createUserWithEmailAndPassword/);
  assert.match(badgeControl, /return null/);
});

test("registration offers personal and corporate accounts plus separate Google and manual paths", () => {
  assert.match(register, /Choose account type/);
  assert.match(register, /setAccountType\("personal"\)/);
  assert.match(register, /setAccountType\("corporate"\)/);
  assert.match(register, /companyName/);
  assert.match(register, /setShowManualForm\(true\)/);
  assert.match(register, /setShowManualForm\(false\)/);
  assert.match(register, /RegistrationTermsConsent/);
  assert.match(register, /formData\.isNotUSCitizen/);
});

test("auth cards do not render hardcoded platform branding or secure-registration labels", () => {
  assert.doesNotMatch(login, /VARBAN MARKETS|INSTITUTIONAL TRADING/);
  assert.doesNotMatch(register, /VARBAN MARKETS|INSTITUTIONAL TRADING|SECURE REGISTRATION|ACCOUNT REGISTRATION/);
});


test("mobile auth routes remain scrollable and allow browser pinch zoom", async () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const viewport = readFileSync("src/components/layout/PublicPageViewport.tsx", "utf8");
  assert.match(layout, /userScalable: true/);
  assert.match(css, /html, body \{ touch-action: auto; \}/);
  assert.match(css, /\.public-page-viewport--full[\s\S]*?overflow-y: auto/);
  assert.match(css, /\.public-page-viewport--full[\s\S]*?touch-action: auto/);
  assert.match(viewport, /public-page-viewport--full/);
  assert.match(login, /min-h-full w-full items-center/);
  assert.match(register, /min-h-full w-full min-w-0 flex-col/);
});

test("Google and manual registration actions have an explicit mobile-safe gap", () => {
  assert.match(register, /flex w-full min-w-0 flex-col gap-4 py-3 sm:gap-5/);
  assert.match(register, /Google[\s\S]*?Register with email/);
});
