import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const landing = read("../../src/app/LandingClient.tsx");
const showcase = read("../../src/components/marketing/DeviceShowcase.tsx");
const css = read("../../src/app/globals.css");

test("landing page includes additive DeviceShowcase while preserving MarketHeroVisual", () => {
  assert.match(landing, /MarketHeroVisual/);
  assert.match(landing, /DeviceShowcase/);
  assert.match(landing, /overflow-x-clip/);
});

test("DeviceShowcase serves responsive AVIF, WebP, and PNG fallback assets with explicit dimensions", () => {
  const requiredAssets = [
    "public/assets/sgm-multi-device-platform.avif",
    "public/assets/sgm-multi-device-platform-480.avif",
    "public/assets/sgm-multi-device-platform.webp",
    "public/assets/sgm-multi-device-platform-480.webp",
    "public/assets/sgm-multi-device-platform.png",
    "public/assets/sgm-mobile-showcase.avif",
    "public/assets/sgm-mobile-showcase-360.avif",
    "public/assets/sgm-mobile-showcase.webp",
    "public/assets/sgm-mobile-showcase-360.webp",
    "public/assets/sgm-mobile-showcase.png",
  ];
  for (const file of requiredAssets) {
    assert.ok(existsSync(new URL(`../../${file}`, import.meta.url)), `Missing asset: ${file}`);
  }

  assert.match(showcase, /<picture>/);
  assert.match(showcase, /type="image\/avif"/);
  assert.match(showcase, /type="image\/webp"/);
  assert.match(showcase, /loading="lazy"/);
  assert.match(showcase, /decoding="async"/);
  assert.match(showcase, /width=\{743\}[\s\S]*height=\{541\}/);
  assert.match(showcase, /width=\{582\}[\s\S]*height=\{683\}/);
  assert.match(showcase, /alt="Skydale Global Market/);
});

test("DeviceShowcase uses theme CSS variables, progressive enhancement, and reduced-motion safeguards", () => {
  assert.match(showcase, /useState<MotionPhase>\('idle'\)/);
  assert.match(showcase, /prefers-reduced-motion: reduce/);
  assert.match(showcase, /IntersectionObserver/);
  assert.match(showcase, /visibilitychange/);
  assert.match(css, /--ds-multi-filter:/);
  assert.match(css, /--ds-mobile-filter:/);
  assert.match(css, /--ds-ground-shadow:/);
  assert.match(css, /\.device-showcase\[data-phase="waiting"\]/);
  assert.match(css, /\.device-showcase\[data-phase="entering"\]/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.device-showcase-item/);
});
