import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("registration is form-only and reuses the shared public header", async () => {
  const page = await read("src/app/register/RegisterClient.tsx");
  const navbar = await read("src/components/layout/Navbar.tsx");
  assert.doesNotMatch(page, /<aside|\/assets\/laptop\.png|registerHero|registerSubtitle/);
  assert.doesNotMatch(page, /<header|<Globe/);
  assert.match(navbar, /sticky top-0 z-\[500\] h-16/);
  assert.match(page, /Registration is intentionally form-only/);
  assert.match(page, /max-w-2xl/);
});

test("registration has a native country calling-code selector and centered Google action", async () => {
  const page = await read("src/app/register/RegisterClient.tsx");
  assert.match(page, /aria-label="Country calling code"/);
  assert.match(page, /COUNTRIES\.map\(c => <option key=\{c\.code\} value=\{c\.dial_code\}/);
  assert.match(page, /setShowManualForm\(true\)/);
  assert.match(page, /Continue with Google/);
  assert.match(page, /Choose account type/);
});

test("registration legal consent has one link and a single checkbox", async () => {
  const legal = await read("src/components/registration/RegistrationTermsConsent.tsx");
  assert.equal((legal.match(/<Link /g) || []).length, 1);
  assert.equal((legal.match(/type="checkbox"/g) || []).length, 1);
  assert.match(legal, /href="\/terms"/);
});

test("sign-in uses the focused institutional card and Google authentication action without reCAPTCHA", async () => {
  const page = await read("src/app/login/page.tsx");
  assert.match(page, /Sign in to your account/);
  assert.match(page, /max-w-md/);
  assert.match(page, /Continue with Google/);
  assert.match(page, /forgot-password/);
  assert.doesNotMatch(page, /data-recaptcha-container|grecaptcha|recaptcha/i);
  assert.doesNotMatch(page, /object-cover|placeholderImages\\.auth/);
});
