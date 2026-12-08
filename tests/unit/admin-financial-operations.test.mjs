import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin deposits expose pending, successful and failed history separately", () => {
  const page = read("src/app/admin/deposits/page.tsx");
  assert.match(page, /\["ALL", "PENDING", "SUCCESSFUL", "FAILED"\]/);
  assert.match(page, /visibleDeposits/);
  assert.match(page, /statusGroup\(tx\.status\)/);
  assert.match(page, /type === "Pending Verification"|tx\.status === "Pending Verification"/);
  const api = read("src/app/api/admin/transactions/route.ts");
  assert.match(api, /DEPOSIT_TYPES = \["Deposit", "Crypto Deposit"\]/);
  assert.match(api, /view === "deposits"/);
  assert.doesNotMatch(page, /collectionGroup\(|loadProfileMap|getDocs\(/);
});

test("admin withdrawals expose full lifecycle and only dispatch awaiting payouts", () => {
  const page = read("src/app/admin/withdrawals/page.tsx");
  assert.match(page, /\["ALL", "PENDING", "SUCCESSFUL", "FAILED"\]/);
  assert.match(page, /visibleWithdrawals/);
  const api = read("src/app/api/admin/transactions/route.ts");
  assert.match(api, /WITHDRAWAL_TYPES = \["Withdrawal", "Crypto Withdrawal"\]/);
  assert.match(api, /limit\(PAGE_SIZE \+ 1\)/);
  assert.doesNotMatch(page, /collectionGroup\(|loadProfileMap|getDocs\(/);
  assert.match(page, /payoutState === "AWAITING_ADMIN_APPROVAL"/);
  assert.match(page, /AWAITING_ADMIN_APPROVAL/);
});

test("client balance endpoint is admin-protected and separates REAL from DEMO", () => {
  const route = read("src/app/api/admin/clients/route.ts");
  const page = read("src/app/admin/users/page.tsx");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /real_balance:/);
  assert.match(route, /demo_balance:/);
  assert.match(page, /accessor\("real_balance"/);
  assert.match(page, /accessor\("demo_balance"/);
  assert.match(page, /\/api\/admin\/clients/);
});

test("admin overview reports distinct REAL and DEMO balance totals", () => {
  const route = read("src/app/api/admin/overview/route.ts");
  const page = read("src/app/admin/page.tsx");
  assert.match(route, /fieldPath: "balance"/);
  assert.match(route, /allUsers\.reduce/);
  assert.match(route, /user\.demoBalance : 10000/);
  assert.match(route, /totalDemoBalance/);
  assert.match(page, /REAL Client Balances/);
  assert.match(page, /DEMO Practice Balances/);
});

test("synthetic-market admin never claims an unpersisted deployment succeeded", () => {
  const page = read("src/app/admin/synthetic-markets/page.tsx");
  assert.match(page, /Configuration is read-only/);
  assert.doesNotMatch(page, /setTimeout\(/);
  assert.doesNotMatch(page, /alert\(/);
  assert.doesNotMatch(page, /Deploy Logic/);
});

test("admin CRUD pages provide visible outcomes instead of alert-only feedback", () => {
  const articles = read("src/app/admin/articles/page.tsx");
  const settings = read("src/app/admin/settings/page.tsx");
  const markets = read("src/app/admin/markets/page.tsx");
  assert.match(articles, /Briefing saved successfully/);
  assert.match(articles, /Briefing could not be saved/);
  assert.match(settings, /Platform settings saved successfully/);
  assert.match(settings, /isSaving/);
  assert.match(markets, /actionMessage/);
  assert.doesNotMatch(markets, /alert\(/);
});

test("admin PIN failures, lockouts and successful verification create security events with request context", () => {
  const route = read("src/app/api/admin/pin/route.ts");
  assert.match(route, /admin_pin_failed/);
  assert.match(route, /admin_pin_lockout/);
  assert.match(route, /admin_pin_attempt_during_lockout/);
  assert.match(route, /admin_pin_malformed_attempt/);
  assert.match(route, /admin_pin_verified/);
  assert.match(route, /sourceIp/);
  assert.match(route, /userAgent/);
  assert.match(route, /attemptsRemaining/);
  assert.match(route, /lockoutMinutes: locked \? 15 : 0/);
});

test("all protected admin APIs record rejected authentication and non-admin access", () => {
  const auth = read("src/app/lib/server/verify-admin.ts");
  assert.match(auth, /recordRejectedAdminAccess/);
  assert.match(auth, /admin_authentication_failed/);
  assert.match(auth, /admin_access_denied/);
  assert.match(auth, /requestPath/);
  assert.match(auth, /sourceIp/);
  assert.match(auth, /userAgent/);
});

test("audit log provides security-event, severity, IP and device investigation filters", () => {
  const page = read("src/app/admin/audit-logs/page.tsx");
  assert.match(page, /Security Events/);
  assert.match(page, /severityFilter/);
  assert.match(page, /pinLockouts/);
  assert.match(page, /Failed \/ Blocked/);
  assert.match(page, /sourceIp/);
  assert.match(page, /userAgent/);
  assert.match(page, /requestPath/);
  assert.match(page, /Export CSV/);
});


test("KYC decisions use a server transaction with atomic audit and pending-state preconditions", () => {
  const route = read("src/app/api/admin/kyc/review/route.ts");
  const panel = read("src/components/admin/KycReviewPanel.tsx");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /db\.runTransaction\(async tx/);
  assert.match(route, /status !== "Pending"/);
  assert.match(route, /tx\.create\(db\.collection\("adminLogs"\)/);
  assert.match(route, /supportedDocument/);
  assert.match(route, /submission\.storageKey/);
  assert.match(route, /submission\.selfieKey/);
  assert.doesNotMatch(route, /getProfileGaps|KYC_PROFILE_INCOMPLETE/);
  assert.match(panel, /\/api\/admin\/kyc\/review/);
  assert.doesNotMatch(panel, /writeBatch\(db\)/);
});

test("withdrawal dispatch setup failures are handled after the dispatch lock", () => {
  const route = read("src/app/api/admin/withdrawals/dispatch/route.ts");
  const lock = route.indexOf('payoutState: "DISPATCHING"');
  const setupTry = route.indexOf("try {", lock);
  const tokenCreate = route.indexOf("resultTokenRef.create", lock);
  assert.ok(lock >= 0 && setupTry > lock && tokenCreate > setupTry,
    "callback-token creation must be inside the guarded post-lock dispatch block");
  assert.match(route, /Payout Setup Failed|DISPATCH_SETUP_FAILED/);
});


test("withdrawal rejection validates and audits refund in review endpoint without requiring M-Pesa configuration", () => {
  const route = read("src/app/api/admin/withdrawals/review/route.ts");
  const dispatch = read("src/app/api/admin/withdrawals/dispatch/route.ts");
  assert.match(route, /action === "reject"/);
  assert.match(route, /Number\.isFinite\(amount\) \|\| amount <= 0/);
  assert.match(route, /WITHDRAWAL_AMOUNT_INVALID/);
  assert.match(route, /tx\.create\(db\.collection\("adminLogs"\)/);
  assert.doesNotMatch(route, /getMpesaConfig|getB2CConfig|initiateMpesaB2CPayout/);
  assert.doesNotMatch(dispatch, /action === "reject"/);
});


test("article create, edit and delete persist through admin APIs with atomic audit events", () => {
  const route = read("src/app/api/admin/articles/route.ts");
  const page = read("src/app/admin/articles/page.tsx");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /db\.runTransaction\(async tx/);
  assert.match(route, /ARTICLE_CREATED/);
  assert.match(route, /ARTICLE_UPDATED/);
  assert.match(route, /ARTICLE_DELETED/);
  assert.match(route, /tx\.create\(db\.collection\("adminLogs"\)/);
  assert.match(page, /\/api\/admin\/articles/);
  assert.doesNotMatch(page, /setDoc\(|deleteDoc\(/);
});


test("production transaction collection-group indexes cover newest-first and status/type ledger filters",()=>{const idx=JSON.parse(read("firestore.indexes.json"));const has=fs=>idx.indexes.some(i=>i.collectionGroup==="transactions"&&i.queryScope==="COLLECTION_GROUP"&&fs.every(([p,o],n)=>i.fields[n]?.fieldPath===p&&i.fields[n]?.order===o));assert.ok(has([["timestamp","DESCENDING"]]));assert.ok(has([["status","ASCENDING"],["type","ASCENDING"],["timestamp","DESCENDING"]]));});
test("deposit review applies provider evidence for M-Pesa and chain evidence for crypto",()=>{const r=read("src/app/api/admin/transactions/review/route.ts");assert.match(r,/providerState === "SUCCESS"/);assert.match(r,/providerResultCode/);assert.match(r,/receiptNumber/);assert.match(r,/checkoutRequestId/);assert.match(r,/type === "Crypto Deposit"/);assert.match(r,/confirmedOnChain/);assert.doesNotMatch(r,/isDeposit && action === "approve" && \(!transaction\.txHash/);});
test("withdrawal approval/rejection is isolated from payout dispatch",()=>{const r=read("src/app/api/admin/withdrawals/review/route.ts"),d=read("src/app/api/admin/withdrawals/dispatch/route.ts"),p=read("src/app/admin/withdrawals/page.tsx");assert.match(r,/verifyAdmin\(req\)/);assert.match(r,/db\.runTransaction\(async tx/);assert.match(r,/APPROVED_AWAITING_DISPATCH/);assert.match(r,/WITHDRAWAL_REJECTED_REFUNDED/);assert.doesNotMatch(r,/initiateMpesaB2CPayout|getB2CConfig/);assert.match(d,/payment\.status !== "Approved"/);assert.match(d,/APPROVED_AWAITING_DISPATCH/);assert.doesNotMatch(d,/action === "reject"/);assert.match(p,/\/api\/admin\/withdrawals\/review/);assert.match(p,/\/api\/admin\/withdrawals\/dispatch/);});
