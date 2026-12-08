import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const forex = readFileSync("src/components/terminal/MobileTerminal.tsx", "utf8");
const derived = readFileSync("src/components/terminal/MobileDerivedTerminal.tsx", "utf8");
const drawer = readFileSync("src/components/terminal/TradeParametersDrawer.tsx", "utf8");
const adminSidebar = readFileSync("src/components/layout/AdminSidebar.tsx", "utf8");
const automation = readFileSync("src/components/automations/AutomationsWorkspace.tsx", "utf8");
const wallet = readFileSync("src/app/client/wallet/WalletClient.tsx", "utf8");
const cryptoRoute = readFileSync("src/app/api/payments/crypto/trc20/deposit/route.ts", "utf8");
const mpesaRoute = readFileSync("src/app/api/payments/mpesa/stk-push/route.ts", "utf8");
const mpesaStatusRoute = readFileSync("src/app/api/payments/mpesa/status/route.ts", "utf8");

test("Forex and Derived mobile terminals share the same full-height bottom trade drawer", () => {
  assert.match(forex, /TradeParametersDrawer/);
  assert.match(derived, /TradeParametersDrawer/);
  assert.doesNotMatch(derived, /import BottomSheet/);
  assert.match(drawer, /trade-parameters-dialog fixed inset-0 z-\[600\] flex w-full min-w-0/);
  assert.match(drawer, /h-\[min\(84dvh,720px\)\]/);
  assert.match(drawer, /items-center justify-center overflow-hidden p-4/);
  assert.match(drawer, /flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden/);
  assert.match(forex, /initialSide=\{selectedSide\}/);
  assert.match(derived, /DerivedTradeControls/);
});

test("admin mobile navigation has its own scrollable region and fixed footer", () => {
  assert.match(adminSidebar, /min-h-0 flex-1 overscroll-contain/);
  assert.match(adminSidebar, /overflow-y-auto overflow-x-hidden touch-pan-y/);
  assert.match(adminSidebar, /shrink-0 border-t border-\[#E4E4E4\]/);
});

test("automation checkout offers wallet, verified M-Pesa top-up and manual-review USDT top-up", () => {
  assert.match(automation, /Varban wallet balance/);
  assert.match(automation, /wallet\?tab=deposit&method=mpesa/);
  assert.match(automation, /wallet\?tab=deposit&method=crypto/);
  assert.match(automation, /not used to unlock strategies directly/);
  assert.match(automation, /purchaseAutomation\(id\)/);
});

test("USDT wallet form submits transaction hash for admin verification without direct credit", () => {
  assert.match(wallet, /\/api\/payments\/crypto\/trc20\/deposit/);
  assert.match(wallet, /TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt/);
  assert.match(wallet, /Submit USDT for verification/);
  assert.match(cryptoRoute, /PENDING_VERIFICATION/);
  assert.match(cryptoRoute, /No balance has been credited/);
  assert.doesNotMatch(cryptoRoute, /tx\.update\(userRef,\s*\{\s*balance/);
});

test("M-Pesa automation top-ups use existing Safaricom-confirmed deposit flow", () => {
  assert.match(wallet, /\/api\/payments\/mpesa\/stk-push/);
  assert.match(wallet, /\/api\/payments\/mpesa\/status/);
  assert.match(mpesaRoute, /initiateMpesaStkPush/);
  assert.match(mpesaStatusRoute, /reconcileMpesaPayment/);
});
