import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const landing = read("../../src/app/LandingClient.tsx");

test("landing page keeps DeviceShowcase removed", () => {
  assert.match(landing, /overflow-x-clip/);
  assert.doesNotMatch(landing, /DeviceShowcase/);
  assert.doesNotMatch(landing, /device-showcase/);
  assert.doesNotMatch(landing, /sgm-multi-device-platform/);
  assert.doesNotMatch(landing, /sgm-mobile-showcase/);
});
