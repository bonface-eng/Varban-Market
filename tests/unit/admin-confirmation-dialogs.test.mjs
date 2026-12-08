import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adminPages = [
  "src/app/admin/users/page.tsx",
  "src/app/admin/inbox/page.tsx",
  "src/app/admin/articles/page.tsx",
  "src/app/admin/deposits/page.tsx",
  "src/app/admin/storage/page.tsx",
  "src/app/admin/withdrawals/page.tsx",
  "src/components/admin/KycReviewPanel.tsx",
];

test("admin destructive and privileged actions use the shared confirmation dialog", async () => {
  for (const path of adminPages) {
    const source = await readFile(new URL(`../../${path}`, import.meta.url), "utf8");
    assert.match(source, /AdminConfirmDialog/, `${path} must use the shared dialog`);
    assert.doesNotMatch(source, /window\.confirm\s*\(/, `${path} must not use browser-native confirmation`);
  }
});

test("shared admin confirmation dialog exposes accessible semantics and prevents duplicate submits", async () => {
  const source = await readFile(new URL("../../src/components/admin/AdminConfirmDialog.tsx", import.meta.url), "utf8");
  assert.match(source, /role="alertdialog"/);
  assert.match(source, /aria-modal="true"/);
  assert.match(source, /disabled=\{busy\}/);
  assert.match(source, /busy \? "Processing…"/);
});

test("support inbox waits for Firestore writes and reports failures", async () => {
  const source = await readFile(new URL("../../src/app/admin/inbox/page.tsx", import.meta.url), "utf8");
  assert.match(source, /authFetch\(user, "\/api\/admin\/inbox"/);
  assert.match(source, /method: "PATCH"/);
  assert.match(source, /method: "DELETE"/);
  assert.match(source, /setActionError\(/);
});


test("support inbox mark-read and delete use server transactions with audit events", async () => {
  const route = await readFile(new URL("../../src/app/api/admin/inbox/route.ts", import.meta.url), "utf8");
  const page = await readFile(new URL("../../src/app/admin/inbox/page.tsx", import.meta.url), "utf8");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /SUPPORT_MESSAGE_MARKED_READ/);
  assert.match(route, /SUPPORT_MESSAGE_DELETED/);
  assert.match(route, /db\.runTransaction\(async tx/);
  assert.match(page, /\/api\/admin\/inbox/);
  assert.doesNotMatch(page, /updateDoc\(|deleteDoc\(/);
});
