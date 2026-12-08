import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("AI admin manual replies commit message and conversation preview atomically", async () => {
  const page = await read("../../src/app/admin/ai/page.tsx");
  assert.match(page, /writeBatch\(db\)/);
  assert.match(page, /batch\.set\(messageRef/);
  assert.match(page, /batch\.update\(conversationRef/);
  assert.match(page, /await batch\.commit\(\)/);
});

test("AI admin actions expose success and failure feedback and write audit events", async () => {
  const page = await read("../../src/app/admin/ai/page.tsx");
  assert.match(page, /actionNotice/);
  assert.match(page, /role=\{actionNotice\.kind === "error" \? "alert" : "status"\}/);
  assert.match(page, /AI_MANUAL_REPLY_SENT/);
  assert.match(page, /AI_HUMAN_TAKEOVER_ENABLED/);
  assert.match(page, /AI_ENGINE_CONFIG_UPDATED/);
  assert.match(page, /\/api\/admin\/audit-log/);
  assert.match(page, /catch \(error\)/);
});

test("AI configuration cannot be overwritten before it loads and save reports its result", async () => {
  const page = await read("../../src/app/admin/ai/page.tsx");
  assert.match(page, /configLoading \|\| isSavingConfig/);
  assert.match(page, /!configForm\.systemPrompt\.trim\(\)/);
  assert.match(page, /AI configuration could not be saved/);
  assert.doesNotMatch(page, /alert\("AI Configuration synchronized\."/);
});
