import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../../src/app/lib/server/firebase-service-account.ts", import.meta.url), "utf8");
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { parseServiceAccountJson } = await import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));

const key = "-----BEGIN PRIVATE KEY-----\\nZmFrZQ==\\n-----END PRIVATE KEY-----";
const account = { project_id: "studio-test", client_email: "firebase-adminsdk@example.iam.gserviceaccount.com", private_key: key };

test("parses valid service-account JSON and normalizes escaped private-key newlines", () => {
  const result = parseServiceAccountJson(JSON.stringify(account));
  assert.equal(result.project_id, account.project_id);
  assert.equal(result.client_email, account.client_email);
  assert.equal(result.private_key, "-----BEGIN PRIVATE KEY-----\nZmFrZQ==\n-----END PRIVATE KEY-----");
});

test("repairs literal newlines pasted inside the private_key JSON string", () => {
  const raw = JSON.stringify(account).replaceAll("\\\\n", "\n");
  const result = parseServiceAccountJson(raw);
  assert.equal(result.private_key, "-----BEGIN PRIVATE KEY-----\nZmFrZQ==\n-----END PRIVATE KEY-----");
});

test("repairs CRLF pasted inside the private_key JSON string", () => {
  const raw = JSON.stringify(account).replaceAll("\\\\n", "\r\n");
  const result = parseServiceAccountJson(raw);
  assert.equal(result.private_key, "-----BEGIN PRIVATE KEY-----\nZmFrZQ==\n-----END PRIVATE KEY-----");
});

test("rejects malformed JSON and incomplete or invalid service accounts", () => {
  assert.throws(() => parseServiceAccountJson("{not-json"));
  assert.throws(() => parseServiceAccountJson(JSON.stringify({ project_id: "x" })), /missing required fields/);
  assert.throws(() => parseServiceAccountJson(JSON.stringify({ ...account, private_key: "not-a-pem" })), /valid PEM/);
});
