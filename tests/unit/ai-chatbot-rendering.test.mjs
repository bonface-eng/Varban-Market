import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../src/app/layout.tsx', import.meta.url);
const chatbot = new URL('../../src/components/ChatSupport.tsx', import.meta.url);
const page = new URL('../../src/app/client/ai/page.tsx', import.meta.url);
const layout = new URL('../../src/components/layout/AuthedLayout.tsx', import.meta.url);
const [rootSource, chatbotSource, pageSource, layoutSource] = await Promise.all([
  readFile(root, 'utf8'),
  readFile(chatbot, 'utf8'),
  readFile(page, 'utf8'),
  readFile(layout, 'utf8'),
]);

test('the full-page AI route renders exactly one chatbot instance', () => {
  assert.equal((rootSource.match(/<ChatSupport\s*\/>/g) || []).length, 1,
    'the root layout should own one global floating assistant');
  assert.equal((pageSource.match(/<ChatSupport\s+embedded\s*\/>/g) || []).length, 1,
    'the AI route should embed one workspace assistant');
  assert.match(chatbotSource, /isFullPage\s*&&\s*!embedded/,
    'the global instance must suppress itself on the embedded AI route');
  assert.match(chatbotSource, /embedded\s*=\s*false/,
    'the embedded mode must be explicit and default off');
  assert.ok(chatbotSource.indexOf('if (isTerminal || isAdmin || (isFullPage && !embedded)) return null;') < chatbotSource.indexOf('<ChatSupportPanel isFullPage={isFullPage} />'),
    'the root instance must return before mounting Firestore-backed chat state');
});

test('AI workspace menu links resolve to real, unique sections', () => {
  const hrefs = [...pageSource.matchAll(/href:\s*'(#[-a-z]+)'/g)].map(match => match[1]);
  assert.equal(hrefs.length, 4, 'expected assistant, image, conversation and support links');
  assert.equal(new Set(hrefs).size, hrefs.length, 'workspace links must be unique');

  const targetIds = [
    ...pageSource.matchAll(/id="(ai-assistant)"/g),
    ...chatbotSource.matchAll(/id="(ai-image-analysis|ai-conversation|ai-support)"/g),
  ].map(match => match[1]);
  for (const href of hrefs) {
    const target = href.slice(1);
    assert.equal(targetIds.filter(id => id === target).length, 1,
      'navigation target #' + target + ' must exist exactly once');
  }
});

test('mobile AI menu has an accessible toggle and closes after navigation', () => {
  assert.match(pageSource, /aria-expanded={mobileMenuOpen}/);
  assert.match(pageSource, /aria-controls="mobile-ai-workspace-menu"/);
  assert.match(pageSource, /id="mobile-ai-workspace-menu"/);
  assert.match(pageSource, /onClick=\{\(\) => setMobileMenuOpen\(open => !open\)\}/);
  assert.match(pageSource, /onClick=\{\(\) => setMobileMenuOpen\(false\)\}/);
  assert.match(pageSource, /lg:hidden/);
  assert.match(pageSource, /h-full min-h-0 w-full flex-col overflow-hidden rounded-none border-0/);
  assert.ok(layoutSource.includes('isAIWorkspace ? "overflow-hidden p-0"'), 'AI workspace must have no desktop page gutters');
  assert.ok(layoutSource.includes('isAIWorkspace ? "h-full min-h-0 w-full max-w-none"'));
  assert.match(pageSource, /absolute left-0 right-0 top-full/);
  assert.match(pageSource, /hidden w-60[\s\S]*lg:block/);
});

test('chat options menu exposes its expanded state and a labelled menu region', () => {
  assert.match(chatbotSource, /aria-expanded={showMore}/);
  assert.match(chatbotSource, /aria-controls="varban-ai-more-menu"/);
  assert.match(chatbotSource, /id="varban-ai-more-menu" role="menu"/);
});

test('mobile chat popup respects safe areas and keeps the composer in the flex layout', () => {
  assert.match(chatbotSource, /fixed inset-x-2 bottom-\[calc\(env\(safe-area-inset-bottom\)\+5\.25rem\)\]/);
  assert.match(chatbotSource, /h-\[min\(620px,calc\(100dvh-7rem\)\)\]/);
  assert.match(chatbotSource, /min-h-0 flex-1 overflow-y-auto/);
  assert.match(chatbotSource, /h-full min-h-0 w-full rounded-none/);
  assert.match(chatbotSource, /<footer id="ai-image-analysis" className="shrink-0/);
});


test('AI workspace uses one assistant header and has no admin system monitor', async () => {
  assert.match(chatbotSource, /\{!isFullPage && \([\s\S]*?<header className="flex shrink-0 items-center/,
    'the embedded workspace must not render a second assistant header');
  assert.match(chatbotSource, /ai-conversation-scrollbar/,
    'the conversation region must use the dedicated scrollbar style');
  assert.doesNotMatch(layoutSource, /AdminTelemetryOverlay|system monitor/i,
    'the authenticated shell must not import or mount an admin system monitor');
});


test('AI workspace hides the global sidebar rail while preserving full-bleed content', () => {
  assert.match(layoutSource, /!isAIWorkspace && \([\s\S]*?<AuthedSidebar/);
  assert.match(layoutSource, /isAIWorkspace \? "overflow-hidden p-0"/);
});

test('assistant launcher opens an in-page responsive popup instead of navigating away', () => {
  assert.match(chatbotSource, /<button[\s\S]*?onClick=\{\(\) => setIsOpen\(true\)\}/);
  assert.match(chatbotSource, /aria-expanded=\{isOpen\}/);
  assert.match(chatbotSource, /aria-controls="varban-chat-popup"/);
  assert.match(chatbotSource, /id="varban-chat-popup"/);
  assert.doesNotMatch(chatbotSource, /href="\/client\/ai"/);
});

test('floating chat stays a contained popup on mobile and desktop', () => {
  assert.match(chatbotSource, /bottom-\[calc\(env\(safe-area-inset-bottom\)\+5\.25rem\)\]/);
  assert.match(chatbotSource, /h-\[min\(620px,calc\(100dvh-7rem\)\)\]/);
  assert.match(chatbotSource, /sm:w-\[min\(440px,calc\(100vw-3rem\)\)\]/);
  assert.match(chatbotSource, /sm:bottom-24/);
});


test('chat popup removes expand controls and suggested prompts', () => {
  assert.doesNotMatch(chatbotSource, /isExpanded(?!Message)|Maximize2|Minimize2|Expand chat|Restore chat size/);
  assert.doesNotMatch(chatbotSource, /SUGGESTIONS|showSuggestions|Suggested prompts|Show suggested prompts/);
});

test('chat popup uses the restored assistant avatar and a light theme', () => {
  assert.match(chatbotSource, /encrypted-tbn0\.gstatic\.com\/images/);
  assert.match(chatbotSource, /bg-white text-\[#172B4D\]/);
  assert.doesNotMatch(chatbotSource, /bg-\[#101010\]|bg-\[#171717\]|bg-\[#1B1B1B\]/);
});


const marketIcon = new URL('../../src/components/MarketIcon.tsx', import.meta.url);
const marketIconSource = await readFile(marketIcon, 'utf8');

test('Forex currency flags use explicit ISO currency mappings', () => {
  assert.match(marketIconSource, /const currencyFlagCodes: Record<string, string>/);
  for (const [currency, flag] of Object.entries({
    USD: 'us', EUR: 'eu', GBP: 'gb', JPY: 'jp', CHF: 'ch',
    CAD: 'ca', AUD: 'au', NZD: 'nz', KES: 'ke', NGN: 'ng',
    GHS: 'gh', ZAR: 'za', AED: 'ae', CNY: 'cn', CNH: 'cn',
    XOF: 'sn', XAF: 'cm', HKD: 'hk', SGD: 'sg', TRY: 'tr',
  })) {
    assert.match(marketIconSource, new RegExp('\\b' + currency + ": '" + flag + "'"),
      currency + ' must resolve to its intended flag code');
  }
  assert.match(marketIconSource, /getFlagCode = \(curr: string\): string \| undefined => currencyFlagCodes\[curr\]/,
    'unknown currency codes must not be guessed from their first two letters');
});

test('unsupported currency codes render readable initials instead of broken flag URLs', () => {
  assert.match(marketIconSource, /!img1Error && getFlagCode\(base\)/);
  assert.match(marketIconSource, /!img2Error && getFlagCode\(quote\)/);
  assert.match(marketIconSource, /base\.substring\(0, 2\)/);
  assert.match(marketIconSource, /quote\.substring\(0, 2\)/);
});


const chatSupportSource = await readFile(new URL('../../src/components/ChatSupport.tsx', import.meta.url), 'utf8');
const supportFlowSource = await readFile(new URL('../../src/ai/flows/support-chat-flow.ts', import.meta.url), 'utf8');

test('guest assistant history is isolated from authenticated Firestore conversations', () => {
  assert.match(chatSupportSource, /const GUEST_CHAT_STORAGE_KEY = 'varban_guest_chat_v1'/);
  assert.match(chatSupportSource, /const GUEST_CHAT_IDLE_TIMEOUT_MS = 30 \* 60 \* 1000/);
  assert.match(chatSupportSource, /window\.sessionStorage\.getItem\(GUEST_CHAT_STORAGE_KEY\)/);
  assert.match(chatSupportSource, /const ownsConversation = Boolean\(user\?\.uid && convData\?\.userId === user\.uid\)/);
  assert.match(chatSupportSource, /user \? \(ownsConversation \? \(remoteMessages \?\? \[\]\) : \[\]\) : guestMessages/);
  assert.match(chatSupportSource, /if \(user && db && sessionId\)/);
  assert.match(chatSupportSource, /else if \(!currentUserRef\.current\)/);
  assert.match(chatSupportSource, /setGuestMessages\(\[\]\)/);
});

test('guest chat expires after inactivity and cannot submit authenticated error reports', () => {
  assert.match(chatSupportSource, /setTimeout\(\(\) => \{\s*setGuestMessages\(\[\]\)/);
  assert.match(supportFlowSource, /tools: input\.userId \? \[logErrorReport\] : \[\]/);
  assert.match(supportFlowSource, /Guest users without an authenticated userId: do not claim an error report was submitted/);
});

test('Forex flags use the valid FlagCDN host and recover when the selected pair changes', () => {
  assert.ok(marketIconSource.includes('https://flagcdn.com/w80/'));
  assert.ok(!marketIconSource.includes('flagcdn.io'));
  assert.match(marketIconSource, /useEffect\(\(\) => \{[\s\S]*?setImg1Error\(false\)[\s\S]*?setImg2Error\(false\)[\s\S]*?\}, \[base, quote\]\)/);
});


test('floating assistant is not mounted on authentication routes', () => {
  assert.match(chatbotSource, /isAuthPage/);
  assert.match(chatbotSource, /login\|register\|sign-in-success\|forgot-password\|reset-password\|verify-email\|auth/);
  assert.match(chatbotSource, /if \(isAuthPage \|\| isTerminal \|\| isAdmin/);
});
