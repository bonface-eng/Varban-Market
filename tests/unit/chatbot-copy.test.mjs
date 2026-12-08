import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../../src/app/lib/chatbot-copy.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { getChatbotCopy } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('chat interface has localized copy for every supported app language', () => {
  for (const locale of ['en', 'fr', 'es', 'pt', 'zh-CN']) {
    assert.ok(getChatbotCopy(locale, 'launch'));
    assert.ok(getChatbotCopy(locale, 'write'));
    assert.ok(getChatbotCopy(locale, 'send'));
    assert.ok(getChatbotCopy(locale, 'secureDescription'));
  }
  assert.equal(getChatbotCopy('fr', 'send'), 'Envoyer le message');
  assert.equal(getChatbotCopy('es', 'send'), 'Enviar mensaje');
  assert.equal(getChatbotCopy('pt', 'send'), 'Enviar mensagem');
  assert.equal(getChatbotCopy('zh-CN', 'send'), '发送消息');
});

test('unknown locale safely falls back to English and zh shorthand is normalized', () => {
  assert.equal(getChatbotCopy('unknown', 'launch'), 'Chat with Varban');
  assert.equal(getChatbotCopy('zh', 'send'), '发送消息');
  assert.equal(getChatbotCopy(undefined, 'send'), 'Send message');
});
