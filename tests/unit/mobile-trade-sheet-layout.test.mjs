import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('trade parameters sheet is exempt from generic dialog width and scroll caps', () => {
  const css = read('../../src/app/globals.css');
  const drawer = read('../../src/components/terminal/TradeParametersDrawer.tsx');
  assert.match(drawer, /trade-parameters-dialog fixed inset-0[^"]*w-full min-w-0/);
  assert.ok(drawer.includes("h-[min(84dvh,720px)]"));
  assert.match(css, /\[class\*="fixed"\]\[class\*="inset-0"\] > \[class\*="max-w-"\]:not\(\.trade-parameters-panel\)/);
  assert.match(drawer, /max-w-lg trade-parameters-panel flex-col/);
  assert.match(drawer, /items-center justify-center overflow-hidden p-4/);
  assert.match(css, /\[role="dialog"\]:not\(\.trade-parameters-dialog\)/);
  assert.match(css, /\[aria-modal="true"\]:not\(\.trade-parameters-dialog\)/);
});

test('both mobile terminal footers reserve the same safe-area height', () => {
  for (const path of ['../../src/components/terminal/MobileTerminal.tsx', '../../src/components/terminal/MobileDerivedTerminal.tsx']) {
    const source = read(path);
    assert.match(source, /h-\[calc\(4rem\+env\(safe-area-inset-bottom\)\)\]/);
    assert.match(source, /pb-\[env\(safe-area-inset-bottom\)\]/);
  }
});

test('execution ticket keeps its action row outside the independently scrolling fields', () => {
  const ticket = read('../../src/components/terminal/ExecutionTicket.tsx');
  assert.match(ticket, /flex h-full min-h-0 w-full min-w-0 max-w-full flex-col overflow-hidden/);
  assert.match(ticket, /min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain/);
  assert.match(ticket, /shrink-0 p-3 pb-\[calc\(0\.75rem\+env\(safe-area-inset-bottom\)\)\]/);
});


test('Forex and Derived execution actions are separated, borderless and have no blue bottom accents', () => {
  const forex = read('../../src/components/terminal/ExecutionTicket.tsx');
  const derived = read('../../src/components/terminal/DerivedTradeControls.tsx');
  assert.match(forex, /BUY/);
  assert.match(forex, /SELL/);
  assert.doesNotMatch(forex, /data-trade-action="true"/);
  assert.match(forex, /border-0 bg-\[#F7F7F5\]/);
  assert.doesNotMatch(forex, /after:bg-\[#0055FF\]/);
  assert.match(derived, /data-trade-review="true"/);
  assert.doesNotMatch(derived, /data-trade-action="true"/);
  assert.match(derived, /border-0/);
  assert.match(derived, /bg-\[#16835B\]/);
  assert.match(derived, /bg-\[#C43D3D\]/);
  assert.doesNotMatch(derived, /after:bg-\[#0055FF\]/);
});


test('mobile order confirmation is an explicit top-layer bottom sheet while desktop terminals use the right sidebar', () => {
  const dialog = read('../../src/components/terminal/OrderConfirmationDialog.tsx');
  const mobileForex = read('../../src/components/terminal/MobileTerminal.tsx');
  const mobileDerived = read('../../src/components/terminal/MobileDerivedTerminal.tsx');
  const desktopForex = read('../../src/app/client/terminal/page.tsx');
  const desktopDerived = read('../../src/app/client/derived-terminal/page.tsx');

  assert.match(mobileForex, /confirmationPresentation="dialog"/);
  assert.match(mobileDerived, /confirmationPresentation="dialog"/);
  assert.match(dialog, /max-sm:left-1\/2/);
  assert.match(dialog, /max-sm:top-1\/2/);
  assert.match(dialog, /max-sm:w-\[calc\(100vw-2rem\)\]/);
  assert.match(dialog, /max-sm:rounded-2xl/);
  assert.match(desktopForex, /confirmationPresentation="sidebar"/);
  assert.match(desktopDerived, /confirmationPresentation="sidebar"/);
});


test('sign-in success is not exposed as a workspace sidebar destination', () => {
  const login = read('../../src/app/login/page.tsx');
  const success = read('../../src/app/sign-in-success/page.tsx');
  const sidebar = read('../../src/components/layout/AuthedSidebar.tsx');
  const chrome = read('../../src/components/layout/SiteChrome.tsx');
  assert.doesNotMatch(login, /Sign-in successful|role="dialog"/);
  assert.match(login, /router\.replace\("\/sign-in-success"\)/);
  assert.match(success, /onAuthStateChanged/);
  assert.match(success, /currentUser\.emailVerified/);
  assert.doesNotMatch(sidebar, /href: "\/sign-in-success"/);
  assert.match(chrome, /pathname === "\/sign-in-success"/);
});

test('mobile ticket wrappers fill the sheet and compact typography is enabled for iPhone 11 dimensions', () => {
  const forex = read('../../src/components/terminal/MobileTerminal.tsx');
  const derived = read('../../src/components/terminal/MobileDerivedTerminal.tsx');
  const css = read('../../src/app/globals.css');
  assert.match(forex, /tour-standard-mobile-order-ticket" className="h-full min-h-0 min-w-0 flex-1 overflow-hidden"/);
  assert.match(derived, /tour-derived-mobile-order-controls" className="h-full min-h-0 min-w-0 flex-1 overflow-hidden"/);
  assert.ok(css.includes("@media (max-width: 430px) and (max-height: 900px)"));
  assert.ok(css.includes('[class*="text-[11px]"]'));
});

test('mobile chart trade actions and persistent Derived contract selector are outside the parameter sheet', () => {
  const forex = read('../../src/components/terminal/MobileTerminal.tsx');
  const derived = read('../../src/components/terminal/MobileDerivedTerminal.tsx');
  const controls = read('../../src/components/terminal/DerivedTradeControls.tsx');
  assert.match(forex, /onClick=\{\(\) => openExecution\('BUY'\)\}/);
  assert.match(forex, /onClick=\{\(\) => openExecution\('SELL'\)\}/);
  assert.match(forex, /onClick=\{\(\) => setActiveView\('CHART'\)\}/);
  assert.match(derived, /derived-mobile-trade-type/);
  assert.match(derived, /selectedType=\{selectedType\}/);
  assert.match(derived, /onSelectedTypeChange=\{setSelectedType\}/);
  assert.match(derived, /setActiveView\('CHART'\)/);
  assert.match(controls, /data-trade-review="true"/);
});

test('shared mobile sheets and selfie capture use centered, width-constrained modal layouts', () => {
  const bottomSheet = read('../../src/components/terminal/BottomSheet.tsx');
  const drawer = read('../../src/components/terminal/TradeParametersDrawer.tsx');
  const liveness = read('../../src/components/account/LivenessCapture.tsx');
  assert.match(bottomSheet, /items-center justify-center p-4/);
  assert.match(bottomSheet, /w-\[calc\(100vw-2rem\)\] max-w-2xl/);
  assert.match(drawer, /items-center justify-center overflow-hidden p-4/);
  assert.match(liveness, /items-center justify-center bg-\[#0A0A0A\]\/80 p-4/);
  assert.match(liveness, /w-\[calc\(100vw-2rem\)\] max-w-md/);
});
