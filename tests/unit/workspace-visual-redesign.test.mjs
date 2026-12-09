import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");

test("shared palette follows the Mile-inspired green, navy, white, and soft-green workspace system", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /--vm-accent: #35B83A/);
  assert.match(css, /--vm-primary: #172B45/);
  assert.match(css, /--vm-surface: #FFFFFF/);
  assert.match(css, /--vm-surface-muted: #F0F8F2/);
  assert.match(css, /--vm-border: #DDE8DF/);
});

test("dark theme remaps shared light surfaces, text, borders, and status colors across routes", () => {
  const css = read("src/app/globals.css");
  const theme = read("src/app/lib/theme-context.tsx");
  const navbar = read("src/components/layout/Navbar.tsx");
  const profileDropdown = read("src/components/layout/ProfileDropdown.tsx");

  assert.match(theme, /prefers-color-scheme: dark/);
  assert.match(theme, /localStorage\.setItem\(STORAGE_KEY, next\)/);
  assert.match(css, /\.dark \.bg-\\\[\\#F3F4F6\\\]/);
  assert.match(css, /\.dark \.text-\\\[\\#333333\\\]/);
  assert.match(css, /\.dark \.border-\\\[\\#E7EFE8\\\]/);
  assert.match(css, /\.dark \.bg-\\\[\\#FDF2F3\\\]/);
  assert.match(css, /\.dark \.bg-\\\[\\#FFFBEB\\\]/);
  assert.match(navbar, /<ThemeToggle variant="icon" className="h-9 w-9" \/>/);
  assert.match(profileDropdown, /<ThemeToggle variant="segmented" \/>/);
});

test("authenticated shell keeps hover-expandable desktop sidebar, simplified mobile header, 5-tab bottom nav, and theme system", () => {
  const layout = read("src/components/layout/AuthedLayout.tsx");
  const sidebar = read("src/components/layout/AuthedSidebar.tsx");
  const adminSidebar = read("src/components/layout/AdminSidebar.tsx");
  const bottomNav = read("src/components/layout/MobileBottomNav.tsx");
  const selector = read("src/components/layout/AccountModeSelector.tsx");
  const profileDropdown = read("src/components/layout/ProfileDropdown.tsx");
  const navbar = read("src/components/layout/Navbar.tsx");
  const rootLayout = read("src/app/layout.tsx");
  const css = read("src/app/globals.css");

  assert.match(layout, /w-\[68px\]/);
  assert.match(layout, /w-64/);
  assert.match(layout, /onMouseEnter=\{\(\) => setIsSidebarHovered\(true\)\}/);
  assert.match(layout, /onMouseLeave=\{\(\) => setIsSidebarHovered\(false\)\}/);
  assert.match(layout, /bg-\[#F0F8F2\]/);
  assert.doesNotMatch(layout, /ClockIcon/);
  assert.doesNotMatch(layout, /flagcdn\.com/);
  assert.doesNotMatch(layout, /href="\/client\/wallet\?tab=deposit"/);
  assert.doesNotMatch(navbar, /<Globe/);
  assert.match(layout, /<AccountModeSelector/);
  assert.match(layout, /<MobileBottomNav/);
  assert.match(layout, /aria-label=\{t\("workspace\.menu\.openNavigation"\)\}/);
  assert.doesNotMatch(profileDropdown, /All Workspace Sections/);

  assert.match(sidebar, /aria-label="Workspace navigation"/);
  assert.match(sidebar, /aria-current=\{isActive \? "page" : undefined\}/);
  assert.match(sidebar, /bg-\[#E7F7E8\] text-\[#248F29\]/);
  assert.match(sidebar, /<span>Online<\/span>/);
  assert.match(sidebar, /href="\/help"/);
  assert.match(sidebar, /href:\s*"\/client\/history"/);
  assert.match(adminSidebar, /group-hover\/sidebar:max-w-\[140px\]/);

  for (const [label, href] of [
    ["Home", "/client/dashboard"],
    ["Charts", "/client/terminal"],
    ["MT5 Bot", "/client/automations"],
    ["News", "/client/news"],
    ["My Account", "/client/account"],
  ]) {
    assert.ok(bottomNav.includes(label), `missing mobile nav label ${label}`);
    assert.ok(bottomNav.includes(href), `missing mobile nav route ${href}`);
  }
  assert.doesNotMatch(bottomNav, /Journal/);
  assert.match(bottomNav, /env\(safe-area-inset-bottom\)/);

  assert.match(selector, /Real/);
  assert.match(selector, /Demo/);
  assert.match(selector, /Unavailable/);
  assert.match(profileDropdown, /ThemeToggle/);
  assert.match(rootLayout, /varban_theme/);
  assert.match(rootLayout, /<ThemeProvider>/);
  assert.match(css, /@custom-variant dark/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("external API proxies enforce AbortSignal timeouts and hooks clear stale errors", () => {
  const newsApi = read("src/app/api/news/route.ts");
  const marketApi = read("src/app/api/market-data/route.ts");
  const useDoc = read("src/firebase/firestore/use-doc.tsx");
  const useCol = read("src/firebase/firestore/use-collection.tsx");

  assert.match(newsApi, /AbortSignal\.timeout\(/);
  assert.match(marketApi, /AbortSignal\.timeout\(/);
  assert.match(useDoc, /setError\(null\)/);
  assert.match(useCol, /setError\(null\)/);
});

test("dashboard actions, equity range controls, and quick actions navigate to existing workspace features", () => {
  const page = read("src/app/client/dashboard/page.tsx");
  for (const href of [
    "/client/wallet?tab=deposit",
    "/client/wallet?tab=withdraw",
    "/client/exchange",
    "/client/terminal",
    "/client/history",
    "/client/watchlist",
    "/client/account?tab=verification",
  ]) assert.ok(page.includes(href), `expected existing route ${href}`);
  assert.match(page, /aria-label="Account metrics"/);
  assert.match(page, /grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4/);
  assert.match(page, /aria-label="Equity history range"/);
  assert.match(page, /Quick Actions/);
  assert.match(page, /formatNumber\(Math\.abs\(metric\.value/);
  assert.match(page, /verificationStatus !== "Verified"/);

  const accountClient = read("src/app/client/account/AccountClient.tsx");
  const modal = read("src/components/ui/modal-dialog.tsx");
  assert.match(accountClient, /<ModalDialog/);
  assert.match(modal, /backdrop-blur-sm/);
});

test("shared inputs remain white on the tinted workspace and expose the green focus ring", () => {
  const input = read("src/components/ui/input.tsx");
  const navbar = read("src/components/layout/Navbar.tsx");
  assert.match(input, /bg-white/);
  assert.match(input, /focus-visible:ring-ring/);
  assert.match(navbar, /h-16/);
  assert.match(navbar, /bg-\[#35B83A\]/);
});
