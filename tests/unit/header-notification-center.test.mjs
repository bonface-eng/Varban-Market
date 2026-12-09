import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("authenticated workspace header mounts the account selector and notification centre", async () => {
  const layout = await read("src/components/layout/AuthedLayout.tsx");
  const selector = await read("src/components/layout/AccountModeSelector.tsx");
  assert.match(layout, /<AccountModeSelector/);
  assert.match(selector, /isReal \? 'Real' : 'Demo'/);
  assert.doesNotMatch(layout, /workspace\.menu\.balance/);
  assert.match(layout, /NotificationCenter/);
  assert.match(layout, /user && <NotificationCenter \/>/);
  assert.doesNotMatch(await read("src/components/layout/Navbar.tsx"), /NotificationCenter/);
});

test("notification centre provides All, Trading, Account and Wallet filters", async () => {
  const component = await read("src/components/notifications/NotificationCenter.tsx");
  for (const label of ["All", "Trading", "Account", "Wallet"]) assert.ok(component.includes(`label: "${label}"`));
  assert.ok(component.includes("categoryOf"));
  assert.ok(component.includes("deposit|withdraw|wallet|payment|mpesa"));
  assert.ok(component.includes("trade|order|position|execution"));
  assert.ok(component.includes("collection(db, `users/${user.uid}/notifications`)"));
});

test("notification panel anchors to the header on desktop and becomes a mobile sheet", async () => {
  const component = await read("src/components/notifications/NotificationCenter.tsx");
  assert.ok(component.includes("fixed left-1/2 top-[calc(50%+2rem)]"));
  assert.ok(component.includes("max-h-[min(70dvh,38rem)]"));
  assert.ok(component.includes("w-[calc(100vw-2rem)]"));
  assert.ok(component.includes("sm:absolute sm:left-auto sm:top-full sm:right-0"));
  assert.ok(component.includes("sm:w-[min(24rem,calc(100vw-2rem))]"));
  assert.ok(component.includes("aria-label=\"Notification categories\""));
  assert.ok(component.includes("You're all caught up"));
});

test("notification centre supports unread counts, per-item read state and mark-all-read", async () => {
  const component = await read("src/components/notifications/NotificationCenter.tsx");
  assert.match(component, /unreadCount/);
  assert.match(component, /aria-expanded=\{open\}/);
  assert.match(component, /updateDoc\(doc\(db, `users\/\$\{user\.uid\}\/notifications`, item\.id\), \{ read: true \}\)/);
  assert.match(component, /Mark all read/);
  assert.match(component, /View notification history/);
  assert.match(component, /client\/account\?tab=alerts/);
});

test("notification data contract documents server-owned system notices and legacy price alert compatibility", async () => {
  const docs = await read("docs/NOTIFICATION_CENTER.md");
  assert.match(docs, /Historical records without an explicit category are treated as automatic/);
  assert.match(docs, /Server-side\/admin producers/);
  assert.match(docs, /Never allow an ordinary client to write platform-wide notices/);
  assert.match(docs, /createdAt.*Unix epoch milliseconds/);
});


test("notification centre stays out of public navigation and desktop terminal toolbars while appearing in mobile headers", async () => {
  const noNotifPaths = [
    "src/components/layout/Navbar.tsx",
    "src/components/layout/AdminHeader.tsx",
    "src/app/client/terminal/page.tsx",
    "src/app/client/derived-terminal/page.tsx",
  ];
  for (const filePath of noNotifPaths) assert.doesNotMatch(await read(filePath), /NotificationCenter/);
  for (const mobilePath of [
    "src/components/terminal/MobileTerminal.tsx",
    "src/components/terminal/MobileDerivedTerminal.tsx",
  ]) assert.match(await read(mobilePath), /NotificationCenter/);
});

test("Derived disclosure is removed and mobile market selection stays accessible", async () => {
  const desktop = await read("src/app/client/derived-terminal/page.tsx");
  const mobile = await read("src/components/terminal/MobileDerivedTerminal.tsx");
  assert.match(desktop, /aria-label="Derived market toolbar"[\s\S]*aria-label="Derived market"/);
  assert.doesNotMatch(desktop, /DerivedIndexDisclosure/);
  assert.doesNotMatch(mobile, /DerivedIndexDisclosure|id="tour-/);
  assert.match(mobile, /activeView === 'MARKETS'/);
  assert.match(mobile, /activeView === 'CHART'/);
  assert.doesNotMatch(desktop, /NotificationCenter/);
  assert.match(mobile, /NotificationCenter/);
});

test("authenticated Forex routes use the shared workspace shell without duplicate public chrome", async () => {
  const siteChrome = await read("src/components/layout/SiteChrome.tsx");
  const forex = await read("src/app/markets/forex/page.tsx");
  assert.match(siteChrome, /pathname\?\.startsWith\("\/markets\/"\)/);
  assert.match(forex, /AdaptiveLayout/);
});

test("admin PIN checks accept an existing signed session without a Firestore read", async () => {
  const route = await read("src/app/api/admin/pin/route.ts");
  const getHandler = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
  assert.ok(getHandler.indexOf("hasValidAdminPinSession") < getHandler.indexOf("getAdminDocument"));
  assert.match(route, /Firestore is temporarily throttling security lookups/);
  const rest = await read("src/app/lib/server/firestore-admin-rest.ts");
  assert.ok(rest.includes("const privateKey = String(parsed.private_key)"));
});
