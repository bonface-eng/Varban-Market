import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const rootLayout = read("../../src/app/layout.tsx");
const css = read("../../src/app/globals.css");
const heroBg = read("../../src/components/marketing/HeroVideoBackground.tsx");
const deviceShowcase = read("../../src/components/marketing/DeviceShowcase.tsx");
const navbar = read("../../src/components/layout/Navbar.tsx");

test("root layout imports smartcharts.css before globals.css and globals.css enforces touch-action: auto", () => {
  const smartIdx = rootLayout.indexOf('@deriv-com/smartcharts-champion/dist/smartcharts.css');
  const globalsIdx = rootLayout.indexOf('./globals.css');
  assert.ok(smartIdx !== -1 && globalsIdx !== -1 && smartIdx < globalsIdx, "smartcharts.css must precede globals.css");
  assert.match(css, /:root,\s*:root body\s*\{\s*touch-action:\s*auto;\s*\}/);
});

test("hero and showcase layers do not project oversized bounding boxes beyond viewport", () => {
  assert.doesNotMatch(css, /\.hero-video-media\s*\{[^}]*transform:\s*scale\(/);
  assert.match(deviceShowcase, /className="device-showcase-backdrop[^"]*overflow-hidden"/);
});

test("HeroVideoBackground optimizes tablet/mobile source selection, preload, and debounce", () => {
  assert.match(heroBg, /max-width:\s*1024px/);
  assert.match(heroBg, /pointer:\s*coarse/);
  assert.match(heroBg, /deviceMemory/);
  assert.match(heroBg, /preload=\{isMobileOrTablet \? 'none' : 'metadata'\}/);
  assert.match(heroBg, /setTimeout\(applyPlayback,\s*100\)/);
});

test("mobile navbar drawer cleans up on Escape and desktop breakpoint", () => {
  assert.match(navbar, /event\.key === "Escape"/);
  assert.match(navbar, /min-width:\s*1024px/);
});
