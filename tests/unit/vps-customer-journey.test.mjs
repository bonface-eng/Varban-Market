import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const read = path => readFile(resolve(process.cwd(), path), "utf8");

test("authenticated VPS plan selection opens the order and payment review page", async () => {
  const page = await read("src/app/client/vps/page.tsx");
  const payment = await read("src/app/client/vps/payment/page.tsx");
  assert.match(page, /\/client\/vps\/payment\?planId=/);
  assert.match(payment, /\/api\/client\/vps\/overview/);
  assert.match(payment, /Payment settlement/);
  assert.match(payment, /Payment unavailable/);
  assert.ok(payment.includes("const paymentEnabled = false"));
  assert.ok(payment.includes("disabled={!paymentEnabled}"));
  assert.match(payment, /\/client\/vps\/setup/);
  assert.match(payment, /No charge will be attempted/);
});

test("VPS guide library provides separate Windows, Linux, platform and security guides", async () => {
  const index = await read("src/app/client/vps/guides/page.tsx");
  const detail = await read("src/app/client/vps/guides/[slug]/page.tsx");
  for (const slug of ["windows-remote-desktop", "linux-ssh", "trading-platform", "security-maintenance"]) {
    assert.ok(index.includes(slug));
    assert.ok(detail.includes('"' + slug + '"'));
  }
  assert.match(detail, /verify the host fingerprint/i);
  assert.match(detail, /private key/i);
  assert.match(detail, /multi-factor authentication/i);
});

test("VPS configuration links to the guide library and does not bypass catalogue checks", async () => {
  const setup = await read("src/app/client/vps/setup/page.tsx");
  assert.match(setup, /\/client\/vps\/guides/);
  assert.match(setup, /data\?\.configured/);
  assert.match(setup, /provider\.configured/);
  assert.match(setup, /Continue to setup guides/);
  assert.equal(setup.includes('const next = "/client/vps/billing'), false);
});
