import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("only admins can release explicitly attested unprompted M-Pesa backlog", async () => {
  const route = await read("src/app/api/admin/mpesa-prompt/route.ts");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /release-unprompted-backlog/);
  assert.match(route, /confirmNoPromptDelivered !== true/);
  assert.match(route, /ADMIN_RELEASED_UNPROMPTED/);
  assert.match(route, /ADMIN_MPESA_UNPROMPTED_BACKLOG_RELEASED/);
  assert.match(route, /mpesaPendingPaymentId === paymentRef\.id/);
});

test("backlog release excludes payments with any recorded Safaricom prompt evidence", async () => {
  const route = await read("src/app/api/admin/mpesa-prompt/route.ts");
  assert.match(route, /!payment\.checkoutRequestId/);
  assert.match(route, /!payment\.merchantRequestId/);
  assert.match(route, /!payment\.promptSentAt/);
  assert.match(route, /payment\.status === "Pending"/);
  assert.match(route, /!payment\.checkoutRequestId/);
  assert.match(route, /!payment\.merchantRequestId/);
  assert.match(route, /!payment\.promptSentAt/);
  assert.match(route, /reconcileMpesaPayment\(uid, pendingId\)/);
});

test("finance dashboard surfaces the backlog and requires explicit operator attestation", async () => {
  const api = await read("src/app/api/admin/finance/route.ts");
  const page = await read("src/app/admin/finance/page.tsx");
  assert.match(api, /mpesaBacklog/);
  assert.match(api, /!row\.checkoutRequestId/);
  assert.match(api, /!row\.merchantRequestId/);
  assert.match(api, /!row\.promptSentAt/);
  assert.match(page, /M-Pesa pending backlog/);
  assert.match(page, /I have verified that no STK prompt was delivered/);
  assert.match(page, /Clear all eligible backlog/);
  assert.match(page, /release-unprompted-backlog/);
});

test("notifications appear in the shared authenticated workspace header and not public chrome", async () => {
  const layout = await read("src/components/layout/AuthedLayout.tsx");
  const navbar = await read("src/components/layout/Navbar.tsx");
  assert.match(layout, /import NotificationCenter/);
  assert.match(layout, /user && <NotificationCenter \/>/);
  assert.doesNotMatch(navbar, /NotificationCenter/);
});
