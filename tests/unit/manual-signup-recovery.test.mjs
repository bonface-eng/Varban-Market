import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("manual signup resumes a previously-created unverified Firebase account", async () => {
  const registration = await read("../../src/app/register/RegisterClient.tsx");
  assert.match(registration, /createUserWithEmailAndPassword\(auth, formData\.email\.trim\(\), formData\.password\)/);
  assert.match(registration, /createError\?\.code !== "auth\/email-already-in-use"/);
  assert.match(registration, /signInWithEmailAndPassword\(auth, formData\.email\.trim\(\), formData\.password\)/);
  assert.match(registration, /existingCredential\.user\.emailVerified/);
  assert.match(registration, /await signOut\(auth\)\.catch/);
  assert.match(registration, /if \(!existingProfile\.exists\(\)\)/);
  assert.match(registration, /await recordTermsAcceptance\(user\)/);
  assert.match(registration, /await handleSendEmailVerification\(user\)/);
  assert.match(registration, /await handleSendOtp\(user\)/);
});

test("manual signup does not replace an existing profile when resuming onboarding", async () => {
  const registration = await read("../../src/app/register/RegisterClient.tsx");
  assert.match(registration, /const existingProfile = await getDoc\(profileRef\)/);
  assert.match(registration, /if \(!existingProfile\.exists\(\)\) \{\s*await setDoc\(profileRef/);
});
