import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('standard live status separates venue readiness from market-session state and checks versioned consent', () => {
  const source = read('../../src/app/lib/server/trading/live-orders.ts');
  assert.match(source, /standardLiveTradingConsent/);
  assert.match(source, /consent\.disclosureVersion === requiredDisclosureVersion/);
  assert.match(source, /account\.tradingPermissions\?\.standardLiveTrading === true/);
  assert.match(source, /availabilityReason/);
  assert.match(source, /gate\.allowed && !!venue && !restricted && optedIn && disclosureAccepted/);
});

test('standard live opt-in requires explicit acknowledgement of the current disclosure version', () => {
  const source = read('../../src/app/lib/server/trading/live-orders.ts');
  assert.match(source, /args\.riskAcknowledged !== true \|\| args\.disclosureVersion !== version/);
  assert.match(source, /standardLiveTradingConsent: \{ accepted: true, riskAcknowledged: true, disclosureVersion: version/);
  assert.match(source, /Disabling trading permission does not erase a still-current disclosure acknowledgement/);
});

test('Derived live status and opt-in use the same persistent, versioned disclosure acknowledgement', () => {
  const status = read('../../src/app/lib/server/derived-live-execution.ts');
  const optIn = read('../../src/app/api/derived/live/opt-in/route.ts');
  assert.match(status, /derivedLiveTradingConsent/);
  assert.match(status, /consent\.disclosureVersion === requiredDisclosureVersion/);
  assert.match(status, /account\.tradingPermissions\?\.derivedLiveTrading === true/);
  assert.match(optIn, /body\.riskAcknowledged !== true \|\| body\.disclosureVersion !== disclosureVersion/);
  assert.match(optIn, /derivedLiveTradingConsent: \{/);
  assert.match(optIn, /Keep a current acknowledgement when the user merely disables live trading/);
});

test('live access panel does not ask again after the current disclosure has been accepted', () => {
  const panel = read('../../src/components/terminal/LiveAccessPanel.tsx');
  assert.match(panel, /const disclosureAccepted = status\?\.disclosureAccepted === true/);
  assert.match(panel, /!disclosureAccepted && \(/);
  assert.match(panel, /Risk disclosure accepted for this version/);
  assert.match(panel, /availabilityReason/);
});

test('mobile execution fields and consent details remain independently scrollable while trade action stays reachable', () => {
  const forex = read('../../src/components/terminal/ExecutionTicket.tsx');
  const derived = read('../../src/components/terminal/DerivedTradeControls.tsx');
  const drawer = read('../../src/components/terminal/TradeParametersDrawer.tsx');
  assert.match(forex, /overflow-y-auto overscroll-contain touch-pan-y/);
  assert.match(derived, /overflow-y-auto overscroll-y-contain touch-pan-y/);
  assert.match(forex, /max-h-\[24dvh\] overflow-y-auto/);
  assert.match(derived, /max-h-\[24dvh\] overflow-y-auto/);
  assert.match(forex, /shrink-0 p-3 pb-\[calc\(0\.75rem\+env\(safe-area-inset-bottom\)\)\]/);
  assert.match(drawer, /w-\[calc\(100vw-2rem\)\] min-w-0 max-w-lg trade-parameters-panel flex-col min-h-0/);
});
