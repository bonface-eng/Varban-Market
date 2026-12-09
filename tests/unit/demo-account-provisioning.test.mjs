import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("Supabase demo provisioning migration is additive, idempotent, and isolates demo funds from live balances", () => {
  const migration = read("db/migrations/20261209_004_demo_account_provisioning.sql");

  assert.match(migration, /ADD COLUMN IF NOT EXISTS demo_account_number text/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS demo_balance numeric\(20,2\) NOT NULL DEFAULT 10000\.00/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS demo_equity numeric\(20,2\) NOT NULL DEFAULT 10000\.00/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS demo_provisioned_at timestamptz/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.trading_accounts/);
  assert.match(migration, /trading_accounts_user_demo_unique/);
  assert.match(migration, /ON CONFLICT \(user_id\) WHERE account_type = 'DEMO' DO NOTHING/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.ensure_demo_account_provisioned/);
  assert.match(migration, /FOR UPDATE/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.reset_demo_account_balance/);
  assert.match(migration, /account_type = 'DEMO' AND is_virtual = true/);
  assert.match(migration, /IF auth\.role\(\) IS DISTINCT FROM 'service_role' THEN/);
  assert.match(migration, /NEW\.demo_balance IS DISTINCT FROM OLD\.demo_balance/);
});

test("signup identity and profile APIs invoke server-side demo account provisioning", () => {
  const identityRoute = read("src/app/api/account/identity/route.ts");
  const profileRoute = read("src/app/api/account/profile/route.ts");
  const demoRoute = read("src/app/api/account/demo/route.ts");
  const service = read("src/app/lib/server/demo-provisioning.ts");
  const walletClient = read("src/app/client/wallet/WalletClient.tsx");
  const accountMode = read("src/app/lib/use-account-mode.ts");

  assert.match(identityRoute, /ensureDemoAccountProvisioned/);
  assert.match(profileRoute, /ensureDemoAccountProvisioned/);
  assert.match(demoRoute, /ensureDemoAccountProvisioned/);
  assert.match(demoRoute, /resetDemoAccountFunds/);
  assert.match(service, /runTransaction/);
  assert.match(service, /ensure_demo_account_provisioned/);
  assert.match(accountMode, /\/api\/account\/demo/);
  assert.doesNotMatch(walletClient, /updateDoc\(doc\(db, 'users', user\.uid\)/);
  assert.match(walletClient, /resetPracticeBalance\(user\)/);
});
