import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(testDir, "../..");
const adminRoot = resolve(projectRoot, "src/app/admin");
const read = (path) => readFile(resolve(projectRoot, path), "utf8");

async function findAdminPages(directory = adminRoot) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const absolute = resolve(directory, entry.name);
    if (entry.isDirectory()) return findAdminPages(absolute);
    return entry.isFile() && /^page\.(tsx|ts|jsx|js)$/.test(entry.name) ? [absolute] : [];
  }));
  return nested.flat().sort();
}

const pageFiles = await findAdminPages();
const pagePaths = pageFiles.map((file) => relative(projectRoot, file).split(sep).join("/"));
const pageByRoute = new Map(pagePaths.map((path) => {
  const route = path === "src/app/admin/page.tsx"
    ? "/admin"
    : `/admin/${path.slice("src/app/admin/".length).replace(/\/page\.(tsx|ts|jsx|js)$/, "")}`;
  return [route, path];
}));

test("admin route discovery includes the complete App Router page tree", () => {
  assert.ok(pagePaths.length >= 20, `Expected the full admin route tree; found ${pagePaths.length} pages.`);
  assert.ok(pageByRoute.has("/admin"), "The admin command centre route must exist.");
  for (const path of pagePaths) {
    assert.match(path, /^src\/app\/admin\/.*\/page\.(tsx|ts|jsx|js)$|^src\/app\/admin\/page\.(tsx|ts|jsx|js)$/,
      `Unexpected admin page path: ${path}`);
  }
});

for (const pagePath of pagePaths) {
  const route = [...pageByRoute.entries()].find(([, path]) => path === pagePath)?.[0] || pagePath;
  test(`admin page ${route} exports a page and uses the authenticated workspace shell`, async () => {
    const source = await read(pagePath);
    assert.match(source, /export\s+default\s+(?:async\s+)?function|export\s+default\s+(?:async\s+)?[A-Za-z_$][\w$]*|export\s+default\s*\(/,
      `${pagePath} must expose a default App Router page component.`);
    assert.match(source, /AuthedLayout\s+from\s+["']@\/components\/layout\/AuthedLayout["']/,
      `${pagePath} must import the shared authenticated admin workspace shell.`);
    assert.match(source, /<AuthedLayout\b/,
      `${pagePath} must render inside the shared authenticated admin workspace shell.`);
  });
}

test("the admin route-group layout applies the PIN gate and prevents search indexing", async () => {
  const layout = await read("src/app/admin/layout.tsx");
  assert.match(layout, /import\s+AdminPinGate\s+from\s+["']@\/components\/admin\/AdminPinGate["']/);
  assert.match(layout, /<AdminPinGate>\s*\{children\}\s*<\/AdminPinGate>/);
  assert.match(layout, /robots\s*:\s*\{/);
  assert.match(layout, /index\s*:\s*false/);
  assert.match(layout, /follow\s*:\s*false/);
});

test("admin PIN gate verifies identity, PIN session and failure states before rendering pages", async () => {
  const gate = await read("src/components/admin/AdminPinGate.tsx");
  assert.match(gate, /if\s*\(!user\)\s*\{[\s\S]*?router\.replace\(["']\/login["']\)/);
  assert.match(gate, /fetch\(["']\/api\/admin\/pin["']/);
  assert.match(gate, /Authorization:\s*`Bearer \$\{await user\.getIdToken\(\)\}`/);
  assert.match(gate, /response\.status\s*===\s*403/);
  assert.match(gate, /data\.sessionActive\s*===\s*true/);
  assert.match(gate, /\^\\d\{6,12\}\$/);
  assert.match(gate, /if\s*\(unlocked\)\s*return\s*<>{children}<\/>/);
  assert.match(gate, /credentials:\s*["']same-origin["']/);
  assert.match(gate, /cache:\s*["']no-store["']/);
});

test("every admin sidebar destination resolves to a real admin page", async () => {
  const sidebar = await read("src/components/layout/AdminSidebar.tsx");
  const routes = [...sidebar.matchAll(/href:\s*["'](\/admin(?:\/[^"']*)?)["']/g)].map((match) => match[1]);
  assert.ok(routes.length > 0, "Admin navigation must expose at least one admin route.");
  for (const route of routes) {
    assert.ok(pageByRoute.has(route), `Admin navigation points to a missing page: ${route}`);
  }
  assert.equal(new Set(routes).size, routes.length, "Admin navigation must not contain duplicate route destinations.");
});

test("finance overview renders financial data when the optional customer directory fails", async () => {
  const page = await read("src/app/admin/finance/page.tsx");
  assert.match(page, /authFetch\(user,\s*["']\/api\/admin\/finance["']/);
  assert.match(page, /authFetch\(user,\s*["']\/api\/admin\/clients["'][\s\S]*?\.catch\(\(\)\s*=>\s*null\)/);
  assert.match(page, /if\s*\(!financeResponse\.ok\)\s*throw/);
  assert.match(page, /setData\(finance\)/);
  assert.match(page, /if\s*\(clientsResponse\?\.ok\)/);
  assert.match(page, /setClients\(\[\]\)/);
  assert.match(page, /Finance data unavailable/);
});

test("finance API protects the ledger and limits profile lookups to displayed activity", async () => {
  const route = await read("src/app/api/admin/finance/route.ts");
  assert.match(route, /await\s+verifyAdmin\(req\)/);
  assert.match(route, /collectionGroup\(["']transactions["']\)/);
  assert.match(route, /const\s+latestRaw\s*=\s*rows\.slice\(0,\s*250\)/);
  assert.match(route, /const\s+displayUids\s*=\s*\[\.\.\.new Set\(/);
  assert.match(route, /latestRaw\.map\(row\s*=>\s*row\.userId\)/);
  assert.match(route, /latestDepositRaw\?\.userId/);
  assert.match(route, /latestWithdrawalRaw\?\.userId/);
  assert.match(route, /db\.getAll\(\.\.\.userRefs\)/);
  assert.doesNotMatch(route, /allTransactions\.docs\.map\(doc\s*=>\s*doc\.ref\.parent\.parent\?\.id\)/);
  assert.match(route, /Cache-Control["']\s*:\s*["']no-store/);
});

test("deposit and withdrawal review pages use authenticated requests and explicit confirmation", async () => {
  const [deposits, withdrawals] = await Promise.all([
    read("src/app/admin/deposits/page.tsx"),
    read("src/app/admin/withdrawals/page.tsx"),
  ]);
  for (const [name, source] of [["deposit", deposits], ["withdrawal", withdrawals]]) {
    assert.match(source, /authFetch\(user/ , `${name} operations must use authenticated API requests.`);
    assert.match(source, /AdminConfirmDialog/, `${name} operations must require explicit confirmation.`);
    assert.match(source, /<AuthedLayout\b/);
  }
  assert.match(deposits, /\/api\/admin\/transactions/);
  assert.match(withdrawals, /\/api\/admin\/withdrawals\/review/);
});

test("platform settings changes are submitted through the authenticated admin API", async () => {
  const page = await read("src/app/admin/settings/page.tsx");
  assert.match(page, /authFetch\(user/);
  assert.match(page, /\/api\/admin\/platform-settings/);
  assert.match(page, /method:\s*["'](?:POST|PATCH|PUT)["']/);
  assert.match(page, /role=\{notice\.kind/);
});

test("live trading governance pages call their dedicated release-control APIs", async () => {
  const [derived, standard] = await Promise.all([
    read("src/app/admin/derived-live/page.tsx"),
    read("src/app/admin/standard-live/page.tsx"),
  ]);
  assert.match(derived, /\/api\/admin\/derived-live\//);
  assert.match(derived, /AuthedLayout/);
  assert.match(standard, /\/api\/admin\/standard-live\//);
  assert.match(standard, /AuthedLayout/);
});

test("admin diagnostics and infrastructure pages do not bypass the protected admin namespace", async () => {
  const [security, observability, webhooks, vps, storage] = await Promise.all([
    read("src/app/admin/security/page.tsx"),
    read("src/app/admin/api-observability/page.tsx"),
    read("src/app/admin/vercel-webhooks/page.tsx"),
    read("src/app/admin/vps-infrastructure/page.tsx"),
    read("src/app/admin/storage/page.tsx"),
  ]);
  for (const [name, source] of [["security", security], ["API observability", observability], ["webhooks", webhooks], ["VPS", vps], ["storage", storage]]) {
    assert.match(source, /<AuthedLayout\b/, `${name} must render in the protected admin shell.`);
  }
  assert.match(webhooks, /\/api\/admin\/vercel-webhooks/);
  assert.match(vps, /\/api\/admin\/vps\/status/);
  assert.match(storage, /authFetch\(user/);
});

test("admin finance operations keep customer STK requests behind explicit charge confirmation", async () => {
  const page = await read("src/app/admin/finance/page.tsx");
  assert.match(page, /if\s*\(!user\s*\|\|\s*!selectedClient\s*\|\|\s*!confirmCharge\s*\|\|\s*sending\)\s*return/);
  assert.match(page, /confirmLiveCharge:\s*true/);
  assert.match(page, /Idempotency-Key/);
  assert.match(page, /\/api\/admin\/mpesa-prompt/);
  assert.match(page, /Wallet credit occurs only after server-side STK Query confirmation/);
});
