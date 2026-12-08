import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("registration presents one unchecked consent checkbox and a single legal-pages link", async () => {
  const component = await read("../../src/components/registration/RegistrationTermsConsent.tsx");
  assert.match(component, /type="checkbox"/);
  assert.match(component, /checked=\{checked\}/);
  assert.match(component, /onChange=\{event => handleChange\(event\.target\.checked\)\}/);
  assert.match(component, /View legal documents/);
  assert.match(component, /showReminder = false/);
  assert.match(component, /Required to create your account/);
  assert.match(component, /href="\/terms"/);
  assert.equal((component.match(/<Link /g) || []).length, 1);
  assert.doesNotMatch(component, /target="_blank"|rel="noopener noreferrer"/);
  assert.doesNotMatch(component, /iframe|readerExpanded|markReadAtEnd|win\.addEventListener|documentElement/);
});

test("email and Google registration require explicit consent and record the current version", async () => {
  const registration = await read("../../src/app/register/RegisterClient.tsx");
  const route = await read("../../src/app/api/account/terms/accept/route.ts");
  assert.match(registration, /!termsAccepted/);
  assert.match(registration, /setSignupAttempted\(true\)/);
  assert.match(registration, /jurisdiction-consent-hint/);
  assert.match(registration, /Please confirm the jurisdiction eligibility declaration/);
  assert.doesNotMatch(registration, /disabled=\{[^}]*!termsAccepted/);
  assert.match(registration, /legal_acceptance:\s*\{\s*accepted:\s*true,\s*version:\s*CURRENT_TERMS_VERSION/);
  const profileMigration = await read("../../db/migrations/20261208_002_supabase_auth_profiles.sql");
  assert.match(profileMigration, /legal_acceptance = CASE WHEN meta \? 'legal_acceptance'/);
  assert.match(registration, /documents: REGISTRATION_LEGAL_DOCUMENTS/);
  assert.doesNotMatch(registration, /termsDocumentsRead|documentsRead/);
  assert.match(route, /body\?\.accepted !== true/);
  assert.match(route, /body\?\.termsVersion !== TERMS_VERSION/);
  assert.doesNotMatch(route, /documentsRead|REQUIRED_DOCUMENTS\.some/);
  assert.match(route, /documentsAccepted: ACCEPTED_DOCUMENTS/);
  assert.match(route, /acceptedAt/);
  assert.match(route, /acceptedByUid: uid/);
});

test("public legal pages remain independent of registration consent tracking", async () => {
  const pages = [
    "terms/page.tsx", "terms/privacy/page.tsx", "terms/risk-disclosure/page.tsx", "terms/aml-kyc/page.tsx",
    "terms/trading-rules/page.tsx", "terms/fees/page.tsx", "terms/complaints/page.tsx", "terms/market-data/page.tsx",
  ];
  for (const path of pages) {
    const page = await read("../../src/app/" + path);
    assert.doesNotMatch(page, /RegistrationTermsConsent|markReadAtEnd|documentsRead/);
  }
});
