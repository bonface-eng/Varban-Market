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

test("authenticated shell keeps full-height sidebar status card and header controls beside the pale workspace", () => {
  const layout = read("src/components/layout/AuthedLayout.tsx");
  const sidebar = read("src/components/layout/AuthedSidebar.tsx");
  assert.match(layout, /w-60 shrink-0 lg:block/);
  assert.match(layout, /w-60 overflow-hidden border-r/);
  assert.match(layout, /bg-\[#F0F8F2\]/);
  assert.match(layout, /href="\/client\/wallet\?tab=deposit"/);
  assert.match(sidebar, /aria-label="Workspace navigation"/);
  assert.match(sidebar, /aria-current=\{isActive \? "page" : undefined\}/);
  assert.match(sidebar, /bg-\[#E7F7E8\] text-\[#248F29\]/);
  assert.match(sidebar, /<span>Online<\/span>/);
  assert.match(sidebar, /href="\/help"/);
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
  assert.match(page, /aria-label="Equity history range"/);
  assert.match(page, /Quick Actions/);
  assert.match(page, /formatNumber\(Math\.abs\(metric\.value/);
  assert.match(page, /verificationStatus !== "Verified"/);
});

test("shared inputs remain white on the tinted workspace and expose the green focus ring", () => {
  const input = read("src/components/ui/input.tsx");
  const navbar = read("src/components/layout/Navbar.tsx");
  assert.match(input, /bg-white/);
  assert.match(input, /focus-visible:ring-ring/);
  assert.match(navbar, /h-16/);
  assert.match(navbar, /bg-\[#35B83A\]/);
});
