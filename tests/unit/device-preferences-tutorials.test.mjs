import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path.replace(/^\.\.\//, "")}`, import.meta.url), "utf8");

test("device permission preferences are stored per authenticated user and browser device", async () => {
  const component = await read("../src/components/account/PermissionsTab.tsx");
  const route = await read("../src/app/api/account/security/preferences/route.ts");
  const migration = await read("../db/migrations/20261208_003_account_security_onboarding.sql");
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

test("tutorial completion and progress are persisted in the user's Supabase record", async () => {
  const component = await read("../src/components/shared/PageTutorial.tsx");
  const route = await read("../src/app/api/account/onboarding/progress/route.ts");
  const migration = await read("../db/migrations/20261208_003_account_security_onboarding.sql");
  assert.match(component, /api\/account\/onboarding\/progress/);
  assert.match(component, /completedSteps/);
  assert.match(component, /completed: next\.completed/);
  assert.match(component, /currentStep: next\.currentStep/);
  assert.match(component, /handlePrevious/);
  assert.match(component, /Retry saving/);
  assert.match(component, /createPortal\(overlay, document\.body\)/);
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /onConflict: "user_id,guide_id"/);
  assert.match(migration, /onboarding_progress ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /auth\.uid\(\) = user_id/);
});

test("tutorial card remains within viewport and is vertically scrollable", async () => {
  const component = await read("../src/components/shared/PageTutorial.tsx");
  assert.match(component, /bottom-\[calc\(env\(safe-area-inset-bottom\)\+12px\)\]/);
  assert.match(component, /max-h-\[min\(48vh,390px\)\]/);
  assert.match(component, /overflow-y-auto overscroll-contain/);
  assert.match(component, /scrollTargetIntoView\(element\)/);
  assert.match(component, /!isVisible && !isCompleted/);
  assert.match(component, /setIsCompleted\(completed\)/);
  assert.match(component, /setIsCompleted\(next\.completed\)/);
  assert.match(component, /completionStorageKey/);
  assert.match(component, /legacyCompleted/);
  assert.match(component, /<Info className="h-5 w-5" aria-hidden="true" \/>/);
  assert.doesNotMatch(component, />Page guide</);
  assert.match(component, /function findTutorialTarget/);
  assert.match(component, /selector.split\(\x27,\x27\)/);
  assert.match(component, /workflowSelector/);
  assert.match(component, /overviewSelector/);
  assert.match(component, /Place the reopen control in the clearest viewport corner/);
  assert.match(component, /overlap \* 100/);
  assert.match(component, /guidePosition ===/);
});

test("workspace tutorial coverage includes every authenticated route family and has a safe fallback", async () => {
  const component = await read("../src/components/shared/WorkspacePageTutorial.tsx");
  const routes = [
    "calendar", "ai", "alerts", "automations", "bots", "derived-history", "exchange",
    "history", "markets", "markets/heatmaps", "markets/screener", "news", "orders",
    "portfolio", "positions", "referral", "vps", "wallet", "watchlist", "account"
  ];
  for (const route of routes) {
    assert.ok(component.includes(`'/client/${route}'`) || component.includes("pathname.startsWith('/client/news/')"), `missing guidance route: ${route}`);
  }
  assert.match(component, /overview: 'Use this workspace to review/);
  assert.doesNotMatch(component, /main \[data-workspace-content\]/);
  for (const selector of ['#ai-assistant', 'main h2', 'main table', 'main iframe', '#plans-heading', 'main form']) {
    assert.ok(component.includes(selector), `missing page-specific tutorial target: ${selector}`);
  }
  const sidebar = await read("../src/components/layout/AuthedSidebar.tsx");
  const paths = [...sidebar.matchAll(/href:\s*"(\/client\/[^"]+)"/g)].map(match => match[1]);
  const dedicated = ['/client/dashboard', '/client/terminal', '/client/derived-terminal', '/client/history', '/client/portfolio', '/client/watchlist', '/client/news', '/client/referral', '/client/wallet'];
  for (const path of paths) {
    assert.ok(component.includes(`'${path}'`) || dedicated.includes(path), `sidebar page has no tutorial assignment: ${path}`);
  }
});

test("standard terminal and My Trades expose dedicated component walkthroughs", async () => {
  const terminal = await read("../src/app/client/terminal/page.tsx");
  const mobile = await read("../src/components/terminal/MobileTerminal.tsx");
  const history = await read("../src/app/client/history/page.tsx");
  assert.match(terminal, /varban_tutorial_standard_terminal_desktop/);
  assert.match(terminal, /varban_tutorial_standard_terminal_mobile/);
  for (const id of ["tour-standard-chart", "tour-standard-market-selector", "tour-standard-order-ticket", "tour-standard-portfolio"]) {
    assert.ok(terminal.includes(id), `standard terminal missing ${id}`);
  }
  for (const id of ["tour-standard-mobile-chart", "tour-standard-mobile-markets", "tour-standard-mobile-positions", "tour-standard-mobile-trade"]) {
    assert.ok(mobile.includes(id), `mobile terminal missing ${id}`);
  }
  assert.match(history, /varban_tutorial_my_trades/);
  for (const id of ["tour-trades-filters", "tour-trades-open", "tour-trades-pending", "tour-trades-closed"]) {
    assert.ok(history.includes(id), `My Trades missing ${id}`);
  }
});

test("Derived terminal tutorials explain real tick expiry, order controls and activity", async () => {
  const desktop = await read("../src/app/client/derived-terminal/page.tsx");
  const mobile = await read("../src/components/terminal/MobileDerivedTerminal.tsx");
  for (const id of ["tour-derived-market", "tour-derived-chart", "tour-derived-order-controls", "tour-derived-activity"]) {
    assert.ok(desktop.includes(id), `Derived desktop tutorial missing ${id}`);
  }
  for (const id of ["tour-derived-mobile-markets", "tour-derived-mobile-chart", "tour-derived-mobile-trade", "tour-derived-mobile-orders"]) {
    assert.ok(mobile.includes(id), `Derived mobile tutorial missing ${id}`);
  }
  assert.match(desktop, /fresh market quote is available/);
  assert.match(desktop, /ticks remaining/);
});

test("dashboard onboarding covers key summary, trade, watchlist, news and platform areas", async () => {
  const tutorial = await read("../src/components/dashboard/OnboardingTutorial.tsx");
  const dashboard = await read("../src/app/client/dashboard/page.tsx");
  for (const id of ["tour-metrics", "tour-trades", "tour-watchlist", "tour-market-news", "tour-platform-integrity"]) {
    assert.ok(tutorial.includes(id), `dashboard tutorial missing ${id}`);
    assert.ok(dashboard.includes(id), `dashboard anchor missing ${id}`);
  }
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
