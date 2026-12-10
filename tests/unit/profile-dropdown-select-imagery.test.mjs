import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const read = path => readFile(resolve(process.cwd(), path), "utf8");

test("profile menu uses the SGM logo, neutral header and account-provided identity", async () => {
  const source = await read("src/components/layout/ProfileDropdown.tsx");
  assert.match(source, /Image src="\/assets\/sgm-icon\.svg"/);
  assert.match(source, /border-b border-\[#E7E3E0\] bg-white/);
  assert.doesNotMatch(source, /bg-\[#071A36\]/);
  assert.doesNotMatch(source, /"Trader"|trader@varbanmarkets\.com/);
  assert.match(source, /displayName \|\| null/);
  assert.match(source, /user\?\.email \|\| null/);
});

test("app select is a custom menu control and preserves select-style change values", async () => {
  const source = await read("src/components/ui/app-select.tsx");
  assert.match(source, /DropdownMenuTrigger/);
  assert.match(source, /DropdownMenuItem/);
  assert.match(source, /onChange\(\{ target, currentTarget: target \}/);
  assert.doesNotMatch(source, /<select\b/);
});

test("all shared navigation and VPS setup selectors use the app dropdown", async () => {
  const paths = [
    "src/components/layout/Navbar.tsx",
    "src/components/layout/ProfileDropdown.tsx",
    "src/components/account/DisplayTab.tsx",
    "src/components/account/ProfileTab.tsx",
    "src/components/account/TradingPreferencesTab.tsx",
    "src/app/client/vps/setup/page.tsx",
    "src/app/client/terminal/page.tsx",
    "src/app/client/derived-terminal/page.tsx",
    "src/components/terminal/DerivedTradeControls.tsx",
    "src/app/admin/transactions/page.tsx",
    "src/app/contact/page.tsx",
    "src/app/about/contact/page.tsx",
    "src/app/admin/synthetic-markets/page.tsx",
    "src/app/forgot-password/page.tsx",
    "src/app/admin/settings/page.tsx",
    "src/app/admin/vercel-webhooks/page.tsx",
    "src/app/markets/forex/page.tsx",
    "src/app/markets/[symbol]/page.tsx",
    "src/app/register/RegisterClient.tsx",
    "src/app/admin/audit-logs/page.tsx",
    "src/components/admin/KycReviewPanel.tsx",
    "src/app/client/wallet/WalletClient.tsx",
    "src/components/account/SecurityQuestionsPanel.tsx",
    "src/components/notifications/CreatePriceAlertModal.tsx",
    "src/components/automations/AutomationsWorkspace.tsx",
    "src/components/automations/AutomationBacktest.tsx",
    "src/components/automations/DerivedAutomationBacktest.tsx",
    "src/app/help/page.tsx",
  ];
  for (const path of paths) {
    const source = await read(path);
    assert.doesNotMatch(source, /<select\b/, path);
    assert.match(source, /<AppSelect\b/, path);
  }
  const workspaceLayout = await read("src/components/layout/AuthedLayout.tsx");
  assert.doesNotMatch(workspaceLayout, /<select\b/);
});

test("VPS customer pages have specific image-led banners, including Windows Remote Desktop", async () => {
  const detail = await read("src/app/client/vps/guides/[slug]/page.tsx");
  const index = await read("src/app/client/vps/guides/page.tsx");
  const setup = await read("src/app/client/vps/setup/page.tsx");
  const plans = await read("src/app/client/vps/page.tsx");
  const payment = await read("src/app/client/vps/payment/page.tsx");
  const billing = await read("src/app/client/vps/billing/page.tsx");
  assert.match(detail, /windows-remote-desktop/);
  assert.match(detail, /terminal_showcase/);
  for (const source of [index, setup, plans, payment, billing]) {
    assert.match(source, /VpsPageBanner/);
  }
});
