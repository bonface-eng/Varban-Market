import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const control = read("src/app/api/admin/standard-live/control/route.ts");
const assignments = read("src/app/api/admin/standard-live/release-administrators/route.ts");
const readiness = read("src/app/api/admin/standard-live/readiness/route.ts");
const adminPage = read("src/app/admin/standard-live/page.tsx");
const adminSidebar = read("src/components/layout/AdminSidebar.tsx");
const forexPanel = read("src/components/terminal/LiveAccessPanel.tsx");

test("Forex release activation is admin-only with kill-switch disable control", () => {
  assert.match(control, /verifyAdmin\(req\)/);
  assert.match(control, /action === "disable"/);
  assert.match(control, /killSwitchActive: true/);
  assert.match(control, /STANDARD_LIVE_TRADING_ENABLED/);
  assert.match(control, /STANDARD_LIVE_TRADING_DISABLED/);
});

test("Forex release evaluates readiness and venue gates", () => {
  assert.match(control, /evaluateExecutionReadiness/);
  assert.match(control, /getExecutionVenue/);
  assert.match(control, /evaluateLiveGate/);
});

test("Forex release assignments are distinct, audited and locked during an active release", () => {
  assert.match(assignments, /requesterEmail === approverEmail/);
  assert.match(assignments, /STANDARD_ADMINS_CANNOT_CHANGE_WHILE_ENABLED/);
  assert.match(assignments, /STANDARD_ADMINS_CANNOT_CHANGE_WHILE_PENDING/);
  assert.match(assignments, /STANDARD_LIVE_RELEASE_ADMINS_UPDATED/);
});

test("Forex governance is linked from admin navigation and exposes the two assignments", () => {
  assert.match(adminSidebar, /Forex Live Governance/);
  assert.match(adminSidebar, /\/admin\/standard-live/);
  assert.match(adminPage, /Administrator 1 · Release requester/);
  assert.match(adminPage, /Administrator 2 · Final approver/);
  assert.match(adminPage, /Approve as second administrator/);
});

test("Forex client provides direct live execution readiness without blocking KYC gates", () => {
  assert.doesNotMatch(forexPanel, /Complete KYC/);
  assert.match(forexPanel, /I have read and accept the current risk disclosure/);
  assert.doesNotMatch(forexPanel, /Admin Bypass/);
  const executionTicket = read("src/components/terminal/ExecutionTicket.tsx");
  assert.match(executionTicket, /status: available \? 'ready' : 'error'/);
  assert.match(executionTicket, /if \(!canExecuteSide\(selectedSide\)\) return/);
});
