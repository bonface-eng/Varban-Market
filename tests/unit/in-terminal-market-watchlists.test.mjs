import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Forex and Derived terminals render independent in-place watchlists', () => {
  const forex = read('../../src/components/terminal/MobileTerminal.tsx');
  const derived = read('../../src/components/terminal/MobileDerivedTerminal.tsx');
  const forexPanel = read('../../src/components/terminal/ForexWatchlistPanel.tsx');
  const derivedPanel = read('../../src/components/terminal/DerivedWatchlistPanel.tsx');

  assert.match(forex, /setActiveView\('WATCHLIST'\)/);
  assert.match(derived, /setActiveView\('WATCHLIST'\)/);
  assert.match(forex, /<ForexWatchlistPanel/);
  assert.match(derived, /<DerivedWatchlistPanel/);
  assert.match(forexPanel, /forexWatchlist/);
  assert.match(derivedPanel, /derivedWatchlist/);
  assert.match(forexPanel, /category === "Forex"/);
  assert.doesNotMatch(forexPanel, /derivedWatchlist/);
  assert.doesNotMatch(derivedPanel, /forexWatchlist/);
});

test('mobile terminal switch keeps four terminal destinations above the five-tab global footer', () => {
  const forex = read('../../src/components/terminal/MobileTerminal.tsx');
  const derived = read('../../src/components/terminal/MobileDerivedTerminal.tsx');
  for (const source of [forex, derived]) {
    const switcher = source.slice(source.indexOf('grid grid-cols-4'), source.indexOf('<main'));
    assert.match(switcher, /grid-cols-4/);
    assert.match(switcher, /Watchlist/);
    assert.match(switcher, /Trade/);
    assert.doesNotMatch(switcher, /bg-\[#0055FF\]|bg-\[#173D66\]/);
    const footer = source.slice(source.indexOf('<footer'), source.indexOf('</footer>') + 9);
    assert.match(footer, /<MobileBottomNav embedded \/>/);
  }
});

test('Firestore rules allow only the owner-scoped Forex and Derived watchlist subcollections', () => {
  const rules = read('../../firestore.rules');
  assert.match(rules, /sub in \['watchlist', 'forexWatchlist', 'derivedWatchlist', 'notifications', 'sessions', 'bots'\]/);
});
