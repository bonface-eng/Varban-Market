import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('authenticated workspace routes suppress the public navbar and footer', async () => {
  const shell = await read('../../src/components/layout/SiteChrome.tsx');
  assert.match(shell, /isAlwaysWorkspaceRoute/);
  assert.match(shell, /isLegacyWorkspaceRoute/);
  assert.match(shell, /isAdaptiveWorkspaceRoute/);
  assert.match(shell, /if \(loading && \(isHelpRoute \|\| isLegacyWorkspaceRoute \|\| isAdaptiveWorkspaceRoute\)\) return null/);
  assert.match(shell, /if \(user && \(isHelpRoute \|\| isLegacyWorkspaceRoute \|\| isAdaptiveWorkspaceRoute\)\) return null/);
});

test('market detail trade entry uses the shared demo ledger, not a fake success timer', async () => {
  const page = await read('../../src/app/markets/[symbol]/page.tsx');
  assert.match(page, /placeTrade\(db, user\.uid, accountMode/);
  assert.match(page, /TIMED_PRACTICE_ONLY/);
  assert.doesNotMatch(page, /placeLiveTrade/);
  assert.doesNotMatch(page, /setTimeout\s*\(/);
  assert.doesNotMatch(page, /Math\.random\s*\(/);
});

test('R2 storage routes validate object keys and paginate recursive operations', async () => {
  const list = await read('../../src/app/api/storage/list/route.ts');
  const remove = await read('../../src/app/api/storage/delete/route.ts');
  const rename = await read('../../src/app/api/storage/rename/route.ts');
  const paths = await read('../../src/app/lib/server/storage-path.ts');
  assert.match(list, /isSafeStoragePrefix/);
  assert.match(list, /ContinuationToken/);
  assert.match(remove, /isSafeStoragePath/);
  assert.match(remove, /DeleteObjectsCommand/);
  assert.match(remove, /ContinuationToken/);
  assert.match(rename, /isSafeStoragePath/);
  assert.match(rename, /ContinuationToken/);
  assert.match(paths, /segment !== "\.\."/);
});

test('R2 health check performs a disposable upload, read-back and delete', async () => {
  const health = await read('../../src/app/api/storage/health/route.ts');
  assert.match(health, /verifyAdmin\(req\)/);
  assert.match(health, /PutObjectCommand/);
  assert.match(health, /GetObjectCommand/);
  assert.match(health, /DeleteObjectCommand/);
  assert.match(health, /transformToByteArray/);
});

test('support chat does not silently expose trade execution as a chatbot action', async () => {
  const chat = await read('../../src/components/ChatSupport.tsx');
  assert.match(chat, /supportChat\(/);
  assert.doesNotMatch(chat, /placeTrade\(/);
});

test('admin security content does not nest a main landmark inside AuthedLayout', async () => {
  const page = await read('../../src/app/admin/security/page.tsx');
  assert.match(page, /AuthedLayout/);
  assert.equal((page.match(/<main\b/g) || []).length, 0);
});

test('every inspected admin route has a navigation entry, including synthetic markets', async () => {
  const sidebar = await read('../../src/components/layout/AdminSidebar.tsx');
  for (const route of [
    '/admin', '/admin/ai', '/admin/users', '/admin/kyc-approvals',
    '/admin/articles', '/admin/finance',
    '/admin/storage', '/admin/automation-pricing', '/admin/security', '/admin/audit-logs',
    '/admin/inbox', '/admin/markets',
    '/admin/synthetic-markets', '/admin/standard-live', '/admin/certificates', '/admin/settings',
  ]) {
    assert.ok(sidebar.includes(`href: "${route}"`), `Missing admin navigation entry: ${route}`);
  }
});


test('real-money trading goes through the server order service and fails closed', async () => {
  const trades = await read('../../src/app/lib/trades.ts');
  const ticket = await read('../../src/components/terminal/ExecutionTicket.tsx');
  const derived = await read('../../src/components/terminal/DerivedTradeControls.tsx');
  const panel = await read('../../src/components/terminal/LiveAccessPanel.tsx');
  const liveClient = await read('../../src/app/lib/live-trading.ts');
  const terminal = await read('../../src/app/client/terminal/page.tsx');
  const ledger = await read('../../src/app/lib/synthetic/use-derived-ledger.ts');
  // The browser-side Firestore writers still refuse real accounts outright.
  assert.match(trades, /if \(mode === 'REAL'\) return \{ ok: false, error: 'REDIRECT_TO_LIVE' \}/);
  assert.match(trades, /if \(pos && !pos\.isDemo\) return \{ ok: false, error: 'REDIRECT_TO_LIVE' \}/);

  // Live orders are only ever sent to the server APIs.
  assert.match(liveClient, /\/api\/trade\/live\/orders/);
  assert.match(terminal, /if \(accountMode === 'REAL'\)[\s\S]*placeLiveTrade/);
  assert.match(ledger, /\/api\/derived\/live\/contracts/);
  // The ticket and Derived controls route live trades to the server and block only when live trading is unavailable or parameters invalid.
  assert.match(ticket, /status: available \? 'ready' : 'error'/);
  assert.match(ticket, /if \(!canExecuteSide\(selectedSide\)\) return/);
  assert.match(ticket, /Enter a valid stop loss\./);
  assert.match(derived, /status: available \? 'ready' : 'error'/);
  assert.match(derived, /const problem = readinessItems\.find/);
  assert.match(panel, /I have read and accept the current risk disclosure/);
  // Real balances are never pushed into the practice wallet.
  assert.doesNotMatch(liveClient, /adoptRemoteBalance\(/);
  assert.match(ledger, /if \(!isLive && Number\.isFinite\(result\.balance\)\) adoptRemoteBalance/);
  assert.doesNotMatch(trades, /Switch to the practice account/);
  assert.doesNotMatch(derived, /Switch to practice mode/);
});

test('Derived real-account contracts use the shared account-aware live ledger', async () => {
  const derived = await read('../../src/components/terminal/DerivedTradeControls.tsx');
  const panel = await read('../../src/components/terminal/LiveAccessPanel.tsx');
  const ledger = await read('../../src/app/lib/synthetic/use-derived-ledger.ts');
  assert.ok(derived.includes("useLiveTrading('derived', accountMode === 'REAL')"));
  assert.ok(derived.includes("status: available ? 'ready' : 'error'"));
  assert.ok(derived.includes("const problem = readinessItems.find"));
  assert.ok(derived.includes("disabled={!selectedActionSide || !!problem"));
  assert.ok(derived.includes("LiveAccessPanel"));
  assert.ok(panel.includes('I have read and accept the current risk disclosure'));
  assert.ok(derived.includes('onExecute({'));
  assert.ok(ledger.includes("const isLive = accountMode === 'REAL'"));
  assert.ok(ledger.includes("isLive ? '/api/derived/live/contracts' : '/api/derived/contracts'"));
  assert.ok(ledger.includes("headers = { 'Idempotency-Key': liveKey.current.key }"));
  assert.ok(ledger.includes("if (!isLive && Number.isFinite(result.balance)) adoptRemoteBalance(result.balance)"));
  assert.ok(!ledger.includes("if (isLive) adoptRemoteBalance"));
});

test('root and deployed Vercel Firestore rules independently protect server-owned trading ledgers', async () => {
  const rootRules = await read('../../firestore.rules');
  const deployedRules = await read('../../vercel/path0/firestore.rules');
  for (const [label, rules] of [['root', rootRules], ['Vercel deployment', deployedRules]]) {
    assert.ok(rules.includes('match /liveOrderIntents/'), label + ': live order intents rule missing');
    assert.ok(rules.includes('match /liveLedger/'), label + ': standard live ledger rule missing');
    assert.ok(rules.includes('match /derivedLiveLedger/'), label + ': Derived live ledger rule missing');
    assert.ok(rules.includes('match /derivedLiveSettlementQueue/'), label + ': settlement queue rule missing');
  }
});


test('admin finance workspace consolidates legacy payment queues and exposes the customer M-Pesa prompt', async () => {
  const sidebar = await read('../../src/components/layout/AdminSidebar.tsx');
  const page = await read('../../src/app/admin/finance/page.tsx');
  const overview = await read('../../src/app/api/admin/finance/route.ts');
  const prompt = await read('../../src/app/api/admin/mpesa-prompt/route.ts');
  assert.ok(sidebar.includes('href: "/admin/finance"'));
  assert.ok(page.includes('/api/admin/mpesa-prompt'));
  assert.ok(page.includes('Deposits by channel'));
  assert.ok(page.includes('Live transaction activity'));
  assert.ok(page.includes('Disputes'));
  assert.ok(overview.includes('collectionGroup("transactions")'));
  assert.ok(overview.includes('successfulDeposits'));
  assert.ok(prompt.includes('verifyAdmin(req)'));
  assert.ok(prompt.includes('reconcileMpesaPayment'));
  assert.ok(prompt.includes('confirmLiveCharge'));
  assert.ok(prompt.includes('adminMpesaPromptRateLimits'));
  assert.ok(prompt.includes('mpesaCallbackTokens'));
});
