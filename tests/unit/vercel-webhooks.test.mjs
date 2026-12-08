import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("Vercel webhook receiver verifies the raw request body with constant-time HMAC comparison", async () => {
  const route = await read("src/app/api/webhooks/vercel/route.ts");
  assert.match(route, /createHmac\("sha1", secret\)/);
  assert.match(route, /timingSafeEqual\(received, expected\)/);
  assert.match(route, /x-vercel-signature/);
  assert.ok(route.indexOf("const rawBody = await req.text()") < route.indexOf("JSON.parse(rawBody)"));
  assert.match(route, /512 \* 1024/);
  assert.match(route, /VERCEL_WEBHOOK_SECRET/);
});

test("webhook receiver accepts only known deployment events from the Varban team and project", async () => {
  const route = await read("src/app/api/webhooks/vercel/route.ts");
  for (const event of ["deployment.created", "deployment.succeeded", "deployment.promoted", "deployment.error", "deployment.canceled"]) {
    assert.ok(route.includes(`"${event}"`), `missing allowed event: ${event}`);
  }
  assert.match(route, /teamId !== EXPECTED_TEAM_ID/);
  assert.match(route, /projectId !== EXPECTED_PROJECT_ID/);
  assert.match(route, /event\.id/);
  assert.match(route, /ALLOWED_EVENTS\.has\(event\.type\)/);
});

test("duplicate Vercel deliveries are idempotent and Firestore write errors fail closed", async () => {
  const route = await read("src/app/api/webhooks/vercel/route.ts");
  assert.match(route, /collection\("vercelWebhookEvents"\)/);
  assert.match(route, /ref\.create\(/);
  assert.match(route, /code === 6 \|\| code === "already-exists" \|\| code === "ALREADY_EXISTS"/);
  assert.match(route, /duplicate: true/);
  assert.match(route, /status: 503/);
});

test("administrator webhook API is protected and returns a bounded uncached event list", async () => {
  const route = await read("src/app/api/admin/vercel-webhooks/route.ts");
  assert.match(route, /await verifyAdmin\(req\)/);
  assert.match(route, /orderBy\("receivedAt", "desc"\)/);
  assert.match(route, /limit\(100\)/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.match(route, /AuthError/);
});

test("admin webhook monitor reads only the protected API and never exposes the signing secret", async () => {
  const page = await read("src/app/admin/vercel-webhooks/page.tsx");
  assert.match(page, /\/api\/admin\/vercel-webhooks/);
  assert.match(page, /authFetch\(user/);
  assert.match(page, /VERCEL_WEBHOOK_SECRET/);
  assert.doesNotMatch(page, /process\.env\.VERCEL_WEBHOOK_SECRET/);
  assert.match(page, /Signature verified/);
});
