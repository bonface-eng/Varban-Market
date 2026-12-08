import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../src/app/lib/client-page-translations.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { clientPageText } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('VPS, automations and account copy is localized for all supported non-English locales', () => {
  const phrases = ['Available VPS plans', 'Marketplace', 'Default order settings', 'Privacy and data choices'];
  for (const locale of ['fr', 'es', 'pt', 'zh-CN']) {
    for (const phrase of phrases) assert.notEqual(clientPageText(locale, phrase), phrase, locale + ': ' + phrase);
  }
});

test('page translation helper preserves English and safely falls back for unknown copy', () => {
  assert.equal(clientPageText('en', 'Available VPS plans'), 'Available VPS plans');
  assert.equal(clientPageText('fr', 'A new untranslated label'), 'A new untranslated label');
});
