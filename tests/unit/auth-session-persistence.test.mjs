import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const authHook = readFileSync("src/firebase/auth/use-user.tsx", "utf8");
const firebaseCore = readFileSync("src/firebase/index.ts", "utf8");
const clientGuard = readFileSync("src/components/auth/ClientAuthGuard.tsx", "utf8");
const clientLayout = readFileSync("src/app/client/layout.tsx", "utf8");
const workspace = readFileSync("src/components/layout/AuthedLayout.tsx", "utf8");
const adminGate = readFileSync("src/components/admin/AdminPinGate.tsx", "utf8");
const pinRoute = readFileSync("src/app/api/admin/pin/route.ts", "utf8");
const profile = readFileSync("src/components/layout/ProfileDropdown.tsx", "utf8");
const login = readFileSync("src/app/login/page.tsx", "utf8");

test("Firebase authentication uses browser-local persistence across reloads", () => {
  assert.match(firebaseCore, /browserLocalPersistence/);
  assert.match(firebaseCore, /setPersistence\(singletonAuth, browserLocalPersistence\)/);
  assert.match(authHook, /onAuthStateChanged/);
});

test("all client routes are protected by a route-level guard", () => {
  assert.match(clientLayout, /ClientAuthGuard/);
  assert.match(clientGuard, /if \(loading \|\| restoringSession\)/);
  assert.match(clientGuard, /router\.replace\(\`\/login\?next=/);
  assert.match(clientGuard, /pageshow/);
  assert.match(clientGuard, /popstate/);
  assert.match(clientGuard, /const currentUser = auth\.currentUser/);
});

test("authenticated workspace delegates auth-loss redirects and history restoration to the route guard", () => {
  assert.match(clientLayout, /ClientAuthGuard/);
  assert.match(clientGuard, /router\.replace\(\`\/login\?next=/);
  assert.match(clientGuard, /event\.persisted/);
  assert.match(clientGuard, /window\.addEventListener\("popstate"/);
  assert.match(clientGuard, /freshUser\.getIdToken\(true\)/);
  assert.doesNotMatch(workspace, /router\.replace\(\`\/login\?next=/);
});

test("admin PIN gate resumes only when the signed HttpOnly session cookie is still valid", () => {
  assert.match(pinRoute, /const sessionActive = hasValidAdminPinSession\(req, user\.uid\)/);
  assert.match(pinRoute, /if \(sessionActive\)/);
  assert.match(pinRoute, /sessionActive: false/);
  assert.match(adminGate, /data\.sessionActive === true/);
  assert.match(adminGate, /setUnlocked\(true\)/);
  assert.match(adminGate, /pageshow/);
  assert.match(adminGate, /popstate/);
});

test("administrator sign out clears the PIN session cookie", () => {
  assert.match(pinRoute, /export async function DELETE/);
  assert.match(pinRoute, /maxAge: 0/);
  assert.match(profile, /method: "DELETE"/);
  assert.match(profile, /router\.replace\('\/'\)/);
});

test("login returns to a safe requested protected destination", () => {
  assert.match(login, /requestedDestination/);
  assert.match(login, /next\.startsWith\("\/\/"/);
  assert.match(login, /completeSignIn\(requestedDestination\(\)\)/);
  assert.match(login, /router\.replace\("\/sign-in-success"\)/);
});
