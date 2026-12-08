import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../src/app/lib/persist-with-rollback.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { persistWithRollback } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('persistence success resolves only after the write and does not roll back', async () => {
  let persisted = false, rolledBack = 0;
  const result = await persistWithRollback(async () => { await Promise.resolve(); persisted = true; }, () => rolledBack++);
  assert.deepEqual(result, { ok: true });
  assert.equal(persisted, true);
  assert.equal(rolledBack, 0);
});

test('persistence failure reports failure and rolls balance back exactly once', async () => {
  let rolledBack = 0;
  const result = await persistWithRollback(async () => { throw new Error('offline'); }, () => rolledBack++, 'Could not save the contract.');
  assert.deepEqual(result, { ok: false, error: 'Could not save the contract.' });
  assert.equal(rolledBack, 1);
});
