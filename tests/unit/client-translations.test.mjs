import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readSource = path => readFile(new URL(path, import.meta.url), 'utf8');

function extractObjectBlock(source, marker) {
  const markerIndex = source.indexOf(marker);
  assert.notEqual(markerIndex, -1, 'Missing locale block: ' + marker);
  const start = source.indexOf('{', markerIndex);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'" || character === '\x60') {
      quote = character;
      continue;
    }
    if (character === '{') depth += 1;
    if (character === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start + 1, index);
    }
  }
  assert.fail('Unclosed locale block: ' + marker);
}

function objectKeys(block) {
  return [...block.matchAll(/(?:^|[,\n{])\s*([A-Za-z_$][\w$]*)\s*:/g)].map(match => match[1]).sort();
}

test('client copy contains the same translation keys in all supported locales', async () => {
  const source = await readSource('../../src/app/lib/client-copy.ts');
  const markers = {
    en: '  en: {',
    fr: '  fr: {',
    es: '  es: {',
    pt: '  pt: {',
    'zh-CN': '  "zh-CN": {',
  };
  const keys = Object.fromEntries(Object.entries(markers).map(([locale, marker]) => [
    locale,
    objectKeys(extractObjectBlock(source, marker)),
  ]));
  const expected = keys.en;
  assert.equal(new Set(expected).size, expected.length, 'English copy must not define duplicate keys');
  for (const locale of Object.keys(markers).filter(locale => locale !== 'en')) {
    assert.deepEqual(keys[locale], expected, 'Translation keys differ for ' + locale);
  }
});

test('workspace translation arrays match the shared key list in every locale', async () => {
  const source = await readSource('../../src/app/lib/workspace-translations.ts');
  const keyBlock = source.match(/const keys\s*=\s*\[([\s\S]*?)\]\s*as const;/);
  assert.ok(keyBlock, 'Workspace translation key list must exist');
  const keyCount = [...keyBlock[1].matchAll(/"(?:[^"\\]|\\.)*"/g)].length;
  const markers = {
    en: 'en: [',
    fr: 'fr: [',
    es: 'es: [',
    pt: 'pt: [',
    'zh-CN': '"zh-CN": [',
  };
  for (const [locale, marker] of Object.entries(markers)) {
    const index = source.indexOf(marker);
    assert.notEqual(index, -1, 'Missing workspace translations for ' + locale);
    const start = source.indexOf('[', index) + 1;
    const end = source.indexOf(']', start);
    const count = [...source.slice(start, end).matchAll(/"(?:[^"\\]|\\.)*"/g)].length;
    assert.equal(count, keyCount, 'Workspace translation count differs for ' + locale);
  }
});


test('trade-history export labels are translated in every supported locale', async () => {
  const source = await readSource('../../src/app/lib/client-copy.ts');
  const markers = {
    en: '  en: {', fr: '  fr: {', es: '  es: {', pt: '  pt: {', 'zh-CN': '  "zh-CN": {',
  };
  for (const [locale, marker] of Object.entries(markers)) {
    const block = extractObjectBlock(source, marker);
    const keys = objectKeys(block);
    assert.ok(keys.includes('historyClosedAt'), locale + ' is missing historyClosedAt');
    assert.ok(keys.includes('historyClosed'), locale + ' is missing historyClosed');
  }
});
