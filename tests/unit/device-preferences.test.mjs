import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path.replace(/^\.\.\//, "")}`, import.meta.url), "utf8");

test("device permission preferences are stored per authenticated user and browser device", async () => {
  const component = await read("../src/components/account/PermissionsTab.tsx");
  const route = await read("../src/app/api/account/security/preferences/route.ts");
  const migration = await read("../db/migrations/20261208_003_account_security.sql");
  assert.match(component, /api\/account\/security\/preferences/);
  assert.match(component, /preferences, browserPermissions: currentStates/);
  assert.match(component, /setSavedAt\(persisted\.updatedAt \? Date\.parse\(persisted\.updatedAt\)/);
  assert.match(component, /const key = 'varban_security_device_id'/);
  assert.match(component, /localStorage\.getItem\(key\)/);
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /eq\("user_id", user\.uid\)/);
  assert.match(migration, /security_device_preferences ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /auth\.uid\(\) = user_id/);
});

test("browser permission grants are distinct from saved app preferences", async () => {
  const component = await read("../src/components/account/PermissionsTab.tsx");
  assert.match(component, /Allow request/);
  assert.match(component, /browser permission grants are controlled separately by your browser/);
  assert.match(component, /No permission is requested automatically/);
  assert.match(component, /getUserMedia/);
  assert.match(component, /Notification\.requestPermission/);
});

test("trade history reads the complete positions collection and normalizes legacy statuses and timestamps", async () => {
  const hook = await read("../src/app/lib/use-positions.ts");
  const normalizer = await read("../src/app/lib/position-normalization.ts");
  assert.match(hook, /collection\(db, `users\/\$\{user\.uid\}\/positions`\)/);
  assert.doesNotMatch(hook, /where\(|orderBy\(/);
  assert.match(hook, /normalizePositionRecord/);
  for (const status of ["active", "live", "pending", "placed", "closed", "settled", "expired"]) {
    assert.ok(normalizer.includes(`"${status}"`), `missing legacy status alias: ${status}`);
  }
  for (const field of ["openedAt", "entryTime", "entryAt", "createdAt", "placedAt", "closedAt", "exitTime", "settledAt"]) {
    assert.ok(normalizer.includes(`record.${field}`), `missing legacy time field: ${field}`);
  }
});

test("Orders and Positions both display active and previously closed account records", async () => {
  const orders = await read("../src/app/client/orders/page.tsx");
  const positions = await read("../src/app/client/positions/page.tsx");
  assert.match(orders, /open: openPositions, pending: orders, closed/);
  assert.match(orders, /Previous closed orders and trades/);
  assert.match(orders, /accountMode === "DEMO"/);
  assert.match(orders, /Managed by execution service/);
  assert.match(positions, /open: positions, pending, closed/);
  assert.match(positions, /Previous closed positions/);
  assert.match(orders, /usePositions\(accountMode\)/);
  assert.match(positions, /usePositions\(accountMode\)/);
});


test("Firestore rules production deployment is manual, explicit and rules-only", async () => {
  const workflow = await read("../.github/workflows/deploy-firestore-rules.yml");
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /DEPLOY_FIRESTORE_RULES/);
  assert.match(workflow, /environment: production/);
  assert.match(workflow, /secrets\.FIREBASE_SERVICE_ACCOUNT/);
  assert.match(workflow, /firebase deploy --only firestore:rules/);
  assert.doesNotMatch(workflow, /firestore:indexes/);
});
