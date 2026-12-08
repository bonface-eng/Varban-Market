import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const read = path => readFile(resolve(process.cwd(), path), "utf8");

test("VPS registration preserves a safe client destination through all registration methods", async () => {
  const register = await read("src/app/register/RegisterClient.tsx");
  const login = await read("src/app/login/page.tsx");
  const publicVps = await read("src/app/platforms/vps/page.tsx");
  assert.match(register, /searchParams\.get\("next"\)/);
  assert.match(register, /router\.push\(requestedDestination\(\)\)/);
  assert.match(login, /completeSignIn\(requestedDestination\(\)\)/);
  assert.match(login, /router\.replace\("\/sign-in-success"\)/);
  assert.match(login, /next\.startsWith\("\/client\/"\)/);
  assert.match(publicVps, /register\?next=/);
  assert.match(publicVps, /client\/vps\/setup\?planId=/);
});

test("VPS account overview is authenticated and scopes every record to the verified Firebase UID", async () => {
  const route = await read("src/app/api/client/vps/overview/route.ts");
  assert.match(route, /verifyUser\(req\)/);
  assert.match(route, /collection\("users"\)\.doc\(user\.uid\)/);
  assert.match(route, /collection\("vpsInstances"\)/);
  assert.match(route, /collection\("vpsInvoices"\)/);
  assert.match(route, /collection\("vpsUsage"\)/);
  assert.match(route, /safeDocs\(instancesSnap, \["name", "status", "planId"/);
  assert.doesNotMatch(route, /safeDocs\(instancesSnap\)/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.match(route, /VPS_PROVIDER_ADAPTER_READY/);
});

test("VPS billing UI displays only persisted invoices and provider usage samples", async () => {
  const page = await read("src/app/client/vps/billing/page.tsx");
  assert.match(page, /Current billing cycle/);
  assert.match(page, /Resource usage history/);
  assert.match(page, /Invoices and payments/);
  assert.match(page, /No provider usage samples have been recorded yet/);
  assert.match(page, /No VPS invoices have been issued/);
  assert.doesNotMatch(page, /Math\.random|fakeUsage|mockInvoice/);
});

test("VPS infrastructure status is protected by administrator identity and PIN verification", async () => {
  const route = await read("src/app/api/admin/vps/status/route.ts");
  const page = await read("src/app/admin/vps-infrastructure/page.tsx");
  assert.match(route, /verifyAdmin\(req\)/);
  assert.match(route, /VPS_PROVIDER_TOKEN_SECRET/);
  assert.match(route, /VPS_PROVIDER_ADAPTER_READY/);
  assert.match(page, /Physical server connection guide/);
  assert.match(page, /secret values are never returned/i);
});

test("VPS provisioning remains disabled until provider, payment and usage gates are ready", async () => {
  const route = await read("src/app/api/admin/vps/status/route.ts");
  assert.match(route, /ready: false, required: true, detail: "Payment settlement/);
  assert.match(route, /ready: false, required: true, detail: "Usage must come from/);
  const publicPage = await read("src/app/platforms/vps/page.tsx");
  assert.match(publicPage, /Provider connection required before provisioning/);
  assert.doesNotMatch(publicPage, /VPS deployed successfully/);
});
