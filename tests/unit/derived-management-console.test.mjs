import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("src/app/admin/derived-live/page.tsx", "utf8");
const sidebar = readFileSync("src/components/layout/AdminSidebar.tsx", "utf8");

test("Derived governance console exposes all eight evidence domains", () => {
  for (const domain of ["legal", "regulatory", "compliance", "operations", "risk", "statistical", "durableWorker", "marketModel"]) {
    assert.ok(page.includes(`"${domain}"`), `missing ${domain} approval domain`);
  }
});

test("Derived governance console uses protected server workflows", () => {
  for (const endpoint of [
    "/api/admin/derived-live/readiness",
    "/api/admin/derived-live/approvals",
    "/api/admin/derived-live/model-validation",
    "/api/admin/derived-live/treasury",
    "/api/admin/derived-live/control",
  ]) assert.ok(page.includes(endpoint), `missing ${endpoint}`);
  assert.match(page, /Authorization:\s*`Bearer \${token}`/);
  assert.match(page, /credentials:\s*"include"/);
});

test("Derived governance console requires separate submit and approve actions", () => {
  for (const action of ["submit", "approve"]) assert.ok(page.includes(`action: "${action}"`));
  assert.match(page, /different assigned reviewer/i);
  assert.match(page, /independent review/i);
});

test("Derived governance is discoverable in the admin navigation", () => {
  assert.ok(sidebar.includes('href: "/admin/derived-live"'));
});

test("Derived trade ticket keeps the server quote disclosure without redundant warning panels", () => {
  const controls = readFileSync("src/components/terminal/DerivedTradeControls.tsx", "utf8");
  assert.match(controls, /const endpoint = accountMode === "REAL" \? "\/api\/derived\/live\/proposal\?" : "\/api\/derived\/quote\?"/);
  assert.match(controls, /const quote = quoteIsCurrent \? serverQuote\?\.quote : null/);
  assert.match(controls, /House edge · server quote/);
  assert.doesNotMatch(controls, /Real money · synthetic market/);
  assert.match(controls, /LiveAccessPanel/);
  assert.match(controls, /market="derived"/);
  assert.match(controls, /status: available \? 'ready' : 'error'/);
  assert.match(controls, /const problem = readinessItems\.find/);
  assert.match(controls, /disabled={!selectedActionSide \|\| !!problem \|\| isProcessing \|\| isQuoteLoading \|\| !quote}/);
});

test("Derived mobile ticket uses the shared Forex bottom drawer with contained scrolling", () => {
  const mobile = readFileSync("src/components/terminal/MobileDerivedTerminal.tsx", "utf8");
  const drawer = readFileSync("src/components/terminal/TradeParametersDrawer.tsx", "utf8");
  assert.match(mobile, /<TradeParametersDrawer/);
  assert.match(mobile, /side="TRADE"/);
  assert.match(mobile, /<DerivedTradeControls/);
  assert.doesNotMatch(mobile, /import BottomSheet/);
  assert.match(drawer, /trade-parameters-dialog fixed inset-0 z-\[600\] flex w-full min-w-0/);
  assert.match(drawer, /h-\[min\(84dvh,720px\)\]/);
  assert.match(drawer, /rounded-2xl/);
  assert.match(drawer, /flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden/);
});

test("admin live release preserves admin authentication, immediate kill-switch disable, and UI master switch", () => {
  const control = readFileSync("src/app/api/admin/derived-live/control/route.ts", "utf8");
  const page = readFileSync("src/app/admin/derived-live/page.tsx", "utf8");
  assert.match(control, /verifyAdmin\(req\)/);
  assert.match(control, /action === "disable"/);
  assert.match(control, /ensureDerivedLiveReady/);
  assert.match(control, /validateDerivedLiveApproval/);
  assert.match(control, /killSwitchActive: true/);
  assert.match(page, /Platform live-trading master switch/);
  assert.match(page, /Confirm enable/);
  assert.match(page, /Disable live trading/);
});

test("Derived governance uses reference-number-only inputs and never uploads compliance documents", () => {
  const page = readFileSync("src/app/admin/derived-live/page.tsx", "utf8");
  const approval = readFileSync("src/app/api/admin/derived-live/approvals/route.ts", "utf8");
  const model = readFileSync("src/app/api/admin/derived-live/model-validation/route.ts", "utf8");
  const treasury = readFileSync("src/app/api/admin/derived-live/treasury/route.ts", "utf8");
  assert.match(page, /Eight-domain compliance document references/);
  assert.match(page, /Official document reference number/);
  assert.match(page, /Model-validation report reference number/);
  assert.match(page, /Bank confirmation document reference number/);
  assert.doesNotMatch(page, /type="file"|FormData|evidenceSha256|uploadEvidence|openEvidence/);
  for (const route of [approval, model, treasury]) {
    assert.match(route, /validDocumentReference/);
    assert.doesNotMatch(route, /evidenceSha256|derivedLiveEvidenceFiles/);
  }
});


test("Derived release administrator assignment endpoint stays protected and distinct", () => {
  const page = readFileSync("src/app/admin/derived-live/page.tsx", "utf8");
  const assignments = readFileSync("src/app/api/admin/derived-live/release-administrators/route.ts", "utf8");
  const control = readFileSync("src/app/api/admin/derived-live/control/route.ts", "utf8");
  assert.match(page, /Admin 1 · Release requester/);
  assert.match(page, /Admin 2 · Final approver/);
  assert.match(page, /Save administrator emails/);
  assert.match(assignments, /verifyAdmin\(req\)/);
  assert.match(assignments, /requesterEmail === approverEmail/);
  assert.match(assignments, /derivedLiveReleaseAdministrators\/config/);
  assert.match(control, /verifyAdmin\(req\)/);
  assert.match(control, /killSwitchActive: true/);
});
