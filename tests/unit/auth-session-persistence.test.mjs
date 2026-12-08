import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const authHook = readFileSync("src/lib/supabase/use-user.ts", "utf8");
const middleware = readFileSync("src/middleware.ts", "utf8");
const clientGuard = readFileSync("src/components/auth/ClientAuthGuard.tsx", "utf8");
const clientLayout = readFileSync("src/app/client/layout.tsx", "utf8");
const workspace = readFileSync("src/components/layout/AuthedLayout.tsx", "utf8");
const adminGate = readFileSync("src/components/admin/AdminPinGate.tsx", "utf8");
const pinRoute = readFileSync("src/app/api/admin/pin/route.ts", "utf8");
const profile = readFileSync("src/components/layout/ProfileDropdown.tsx", "utf8");
const login = readFileSync("src/app/login/page.tsx", "utf8");

test("Supabase authentication restores and observes the cookie-backed session", () => {
  assert.match(authHook, /createClient\(\)/);
  assert.match(authHook, /supabase\.auth\.getUser\(\)/);
  assert.match(authHook, /supabase\.auth\.onAuthStateChange/);
  assert.match(authHook, /subscription\.unsubscribe\(\)/);
  assert.doesNotMatch(authHook, /firebase\/auth|onAuthStateChanged/);
});

test("Supabase middleware validates users, refreshes cookies, and protects account routes", () => {
  assert.match(middleware, /createServerClient/);
  assert.match(middleware, /supabase\.auth\.getUser\(\)/);
  assert.match(middleware, /cookiesToSet\.forEach/);
  assert.match(middleware, /protectedPage/);
  assert.match(middleware, /user\.email_confirmed_at/);
  assert.match(middleware, /\/verify-email/);
  assert.doesNotMatch(middleware, /@\/firebase|firebase\/auth/);
});

test("all client routes are protected by a route-level guard", () => {
  assert.match(clientLayout, /ClientAuthGuard/);
  assert.match(clientGuard, /if \(loading \|\| restoringSession\)/);
  assert.match(clientGuard, /router\.replace\(\`\/login\?next=/);
  assert.match(clientGuard, /pageshow/);
  assert.match(clientGuard, /popstate/);
  assert.match(clientGuard, /useUser/);
  assert.match(clientGuard, /user\.reload\(\)/);
  assert.match(clientGuard, /user\.getIdToken\(true\)/);
  assert.doesNotMatch(clientGuard, /@\/firebase/);
});

test("authenticated workspace delegates auth-loss redirects and history restoration to the route guard", () => {
  assert.match(clientLayout, /ClientAuthGuard/);
  assert.match(clientGuard, /router\.replace\(\`\/login\?next=/);
  assert.match(clientGuard, /event\.persisted/);
  assert.match(clientGuard, /window\.addEventListener\("popstate"/);
  assert.match(clientGuard, /user\.getIdToken\(true\)/);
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
