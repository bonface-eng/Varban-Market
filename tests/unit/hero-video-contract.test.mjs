import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const landing = read("../../src/app/LandingClient.tsx");
const heroBg = read("../../src/components/marketing/HeroVideoBackground.tsx");
const css = read("../../src/app/globals.css");

test("landing hero mounts HeroVideoBackground while preserving copy, links, and MarketHeroVisual", () => {
  assert.match(landing, /HeroVideoBackground/);
  assert.match(landing, /MarketHeroVisual/);
  assert.match(landing, /Trade global markets with clarity/);
  assert.match(landing, /Access forex, crypto, commodities and indices from one focused platform\./);
  assert.match(landing, /Open an account/);
  assert.match(landing, /Explore markets/);
  assert.match(landing, /href="\/risk-disclosure"/);
});

test("hero video and poster assets exist in public/assets", () => {
  const assets = [
    "public/assets/sgm-hero-bg-v1.mp4",
    "public/assets/sgm-hero-bg-v1.webm",
    "public/assets/sgm-hero-bg-mobile-v1.mp4",
    "public/assets/sgm-hero-bg-mobile-v1.webm",
    "public/assets/sgm-hero-poster-v1.avif",
    "public/assets/sgm-hero-poster-v1.webp",
    "public/assets/sgm-hero-poster-v1.jpg",
  ];
  for (const file of assets) {
    assert.ok(existsSync(new URL(`../../${file}`, import.meta.url)), `Missing hero asset: ${file}`);
  }
});

test("HeroVideoBackground configures muted autoplay, fallbacks, and pause controls", () => {
  assert.match(heroBg, /autoPlay/);
  assert.match(heroBg, /muted/);
  assert.match(heroBg, /loop/);
  assert.match(heroBg, /playsInline/);
  assert.match(heroBg, /preload=\{isMobileOrTablet \? 'none' : 'metadata'\}/);
  assert.match(heroBg, /disablePictureInPicture/);
  assert.match(heroBg, /tabIndex=\{-1\}/);
  assert.match(heroBg, /aria-hidden="true"/);
  assert.match(heroBg, /prefers-reduced-motion: reduce/);
  assert.match(heroBg, /saveData/);
  assert.match(heroBg, /slow-2g/);
  assert.match(heroBg, /IntersectionObserver/);
  assert.match(heroBg, /visibilitychange/);
  assert.match(heroBg, /\.catch\(/);
  assert.match(heroBg, /onError=/);
  assert.match(css, /\.hero-video-scrim/);
  assert.match(css, /\.hero-video-fold-fade/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.hero-video-stream/);
});
