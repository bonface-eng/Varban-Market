import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('global body styles do not disable normal text selection', async () => {
  const css = await read('../../src/app/globals.css');
  assert.doesNotMatch(css, /body\s*\{[^}]*user-select\s*:\s*none/s);
});

test('VPS content does not create a nested main landmark inside the authenticated layout', async () => {
  const page = await read('../../src/app/client/vps/page.tsx');
  assert.equal((page.match(/<main\b/g) || []).length, 0);
  assert.equal((page.match(/<div className="mx-auto w-full max-w-7xl space-y-8 pb-16">/g) || []).length, 1);
});
