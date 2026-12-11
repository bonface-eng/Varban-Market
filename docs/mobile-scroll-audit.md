# Mobile & Tablet Scroll / Responsiveness Audit

Date: 2026-12-11
Branch: `fix/mobile-scroll-responsive` (branched from `main` at `92542ae`)
Target route: `/` (`src/app/LandingClient.tsx` inside `src/app/layout.tsx`)

---

## Executive Summary

Reproduced in headless Chromium via CDP under `4x` CPU throttling, Slow 4G network (`1.6 Mbps`, `150 ms` latency), and touch emulation across iPhone 14 (`390×844`), Pixel 7 (`412×915`), iPad portrait (`768×1024`), and iPad landscape (`1024×768`).

- **Primary Root Cause (Confirmed):** `@deriv-com/smartcharts-champion/dist/smartcharts.css` is imported **after** `./globals.css` in `src/app/layout.tsx` (lines 2–3). `smartcharts.css` sets `body,html{margin:0;touch-action:none}`, overriding `html, body { touch-action: auto; }` in `src/app/globals.css` (line 484). As a result, `getComputedStyle(document.documentElement).touchAction` and `getComputedStyle(document.body).touchAction` resolve to `"none"`, causing touch swipes over the landing page (`390×844`, `412×915`, `768×1024`, `1024×768`) to return **`0px` vertical scroll** (`afterHeroSwipe: 0`).
- **Secondary Causes / Hardening Confirmed:**
  1. `HeroVideoBackground.tsx` (line 40) uses `(max-width: 767px)` for mobile video selection and `preload="metadata"`, causing tablets (`768×1024`, `1024×768`) to download and decode the desktop `sgm-hero-bg-v1.webm` (`715 KB`) stream and triggering `48 fps` + `3` main-thread long tasks (`54 ms`, `88 ms`, `184 ms`) on `412×915` under `4x` CPU throttling.
  2. `.hero-video-media` in `src/app/globals.css` (lines 965–968) applies `transform: scale(1.02)`, pushing the poster `<img>` and `<video>` bounding boxes `4–10 px` outside the viewport (`[-4, 394]` at `390px`, `[-10, 1034]` at `1024px`) even though blur is already baked into the video/poster.
  3. `DeviceShowcase.tsx` (line 88) renders decorative `<ellipse>` / `<circle>` primitives inside `.device-showcase-backdrop` without `overflow-hidden` on the `<svg>`, producing out-of-bounds primitive rects (`[-613, 989]` at `390px`).

---

## Bisect Evidence (`390×844`, `4x` CPU throttle, touch swipe `240px` over hero)

| Experiment | `html.touchAction` | `window.scrollY` after swipe | FPS | Result |
| --- | --- | --- | --- | --- |
| `0_baseline` | `none` | `0` | 61 | Touch scroll blocked |
| `a_video_removed` | `none` | `0` | 61 | Still blocked |
| `b_css_filter_transform_removed` | `none` | `0` | 56 | Still blocked |
| `c_animations_disabled` (`prefers-reduced-motion: reduce`) | `none` | `0` | 61 | Still blocked |
| `d_overlays_hidden` (cookie, chat, PWA) | `none` | `0` | 61 | Still blocked |
| `e_touch_action_auto_fix` (`html, body { touch-action: auto }`) | `auto` | **`225`** | 60 | **Touch scroll restored** |

Matched CSS rules observed on `<html>` via CDP `CSS.getMatchedStylesForNode`:
1. `.public-page-viewport, body, html` -> `touch-action: auto` (`globals.css`)
2. `body, html` -> `margin: 0; touch-action: none` (`smartcharts.css`, later in cascade)

---

## Hypothesis-by-Hypothesis Evaluation

1. **Hero video (size, preload, tablet selection, off-screen pause):** **PARTIALLY CONFIRMED (secondary perf/bandwidth issue, not the scroll lock).**
   - `HeroVideoBackground.tsx` correctly uses `muted`, `loop`, `playsInline`, and `IntersectionObserver` + `visibilitychange` pause/resume, and encoded assets are small (`362 KB` mobile MP4, `715 KB` desktop WebM).
   - However, `(max-width: 767px)` left tablets (`768×1024`, `1024×768`) downloading `sgm-hero-bg-v1.webm` (`715 KB`) with `preload="metadata"`, and lacked a `deviceMemory` low-memory check and `preload="none"` deferral on touch/tablet devices. Under `4x` CPU throttling on `412×915`, `fps` dipped to `48` with `3` long tasks (`54 ms`, `88 ms`, `184 ms`).
2. **Runtime blur cost (`filter: blur` / `backdrop-filter`):** **REJECTED.**
   - Blur (`gblur=sigma=2.2`) is baked into the encoded MP4/WebM and AVIF/WebP/JPG posters. Zero runtime CSS `filter: blur()` or `backdrop-filter` is used in the hero (`b_css_filter_transform_removed` did not restore scroll).
3. **Scroll lock (`overflow: hidden` / `position: fixed` / `touch-action: none`):** **CONFIRMED (PRIMARY ROOT CAUSE).**
   - `html` and `body` computed `overflow-y` (`auto` / `visible`) and `position` (`static` / `relative`) were intact even after opening and closing the mobile menu.
   - However, `smartcharts.css` loaded after `globals.css` in `src/app/layout.tsx` (lines 2–3) applied `body,html{margin:0;touch-action:none}`, locking touch panning across the entire document on mobile and tablet.
4. **Layout (`100vh` / fixed-height hero / nested scrollers):** **REJECTED.**
   - Hero `<section>` in `src/app/LandingClient.tsx` uses padding (`py-14 sm:py-20 lg:py-24`) with no `100vh`/`h-screen`, `PublicPageViewport` uses `overflow: visible`, and `body` uses `min-h-dvh`.
5. **Horizontal overflow & viewport meta:** **PARTIALLY CONFIRMED (element bounds, not document `scrollWidth`).**
   - `<meta name="viewport">` is `width=device-width, initial-scale=1, user-scalable=yes` (`src/app/layout.tsx` line 81–85), and `document.documentElement.scrollWidth === clientWidth` at `390`, `412`, `768`, `1024`.
   - However, `.hero-video-media` (`src/app/globals.css` line 967) uses `transform: scale(1.02)`, extending element bounds `4–10 px` outside the viewport, and `DeviceShowcase.tsx` `<svg className="device-showcase-backdrop">` lacks `overflow-hidden`, letting child `<ellipse>`/`<circle>` bounds extend to `[-613, 989]`.
6. **Scroll libraries & observers:** **REJECTED (with minor hardening).**
   - No smooth-scroll/hijack library (`Lenis`, `Locomotive`, `GSAP`, `fullpage`) exists in `package.json`. `IntersectionObserver` in `HeroVideoBackground.tsx`, `MarketHeroVisual.tsx`, and `DeviceShowcase.tsx` did not block scrolling (`c_animations_disabled` left scroll frozen at `0`). Adding a short debounce (`100 ms`) to `HeroVideoBackground` prevents rapid play/pause churn during fast flicks.
7. **Animations:** **REJECTED.**
   - Disabling all animations (`prefers-reduced-motion: reduce`) kept `yAfterHeroSwipe: 0`. Hero overlay text renders at `opacity: 1` by default, and `DeviceShowcase` cleans up `will-change` after entrance and disables ambient loops below `768px`.
8. **Main-thread / hydration:** **MINOR / SECONDARY.**
   - Initial load on `412×915` under `4x` CPU + Slow 4G showed `ScriptDuration: 0.272 s`, `LayoutDuration: 0.292 s`, and `3` long tasks (`54 ms`, `88 ms`, `184 ms`). Deferring mobile/tablet video preload (`preload="none"`) reduces main-thread and network contention during initial hydration.
   - Note: on the initial uncached `375×667` navigation under `4x` CPU + Slow 4G, the test harness timed out at `4000 ms` before document load completed (`Nodes: 75`).
9. **Fixed floating logo button & overlays:** **REJECTED.**
   - Hiding `CookieConsent`, `ChatSupport`, and `PwaRuntime` (`d_overlays_hidden`) kept `yAfterHeroSwipe: 0`. Note that `CookieConsent` (`touch-action: pan-y`) happened to allow swiping only when a touch started directly on the cookie card itself, masking the document-wide `touch-action: none` bug in lower-viewport swipes.
   - `Navbar.tsx` mobile drawer (`z-[1000]`) lacks `Escape` key dismissal and breakpoint/route-change cleanup.
10. **Breakpoints:** **CONFIRMED FOR HERO MEDIA QUERY.**
    - `HeroVideoBackground.tsx` switched to desktop video at `768px` instead of `> 1024px`, serving desktop video to portrait (`768×1024`) and landscape (`1024×768`) tablets.

---

## Confirmed Fixes to Apply

1. **`src/app/layout.tsx`:** Import `@deriv-com/smartcharts-champion/dist/smartcharts.css` **before** `./globals.css` so global document styles (`touch-action: auto`, typography, surfaces) take precedence over SmartCharts' global `body,html` reset.
2. **`src/app/globals.css`:** Add `:root, :root body { touch-action: auto; }` after `html, body { touch-action: auto; }` for explicit specificity protection `(0,1,1)` over third-party `(0,0,1)` rules, and remove `transform: scale(1.02)` from `.hero-video-media` (blur is already baked in).
3. **`src/components/marketing/HeroVideoBackground.tsx`:**
   - Extend mobile/tablet source selection to `(max-width: 1024px), (pointer: coarse)` so phones and tablets use the lightweight `362 KB` mobile MP4/WebM variant.
   - Use `preload={isMobileOrTablet ? 'none' : 'metadata'}` and degrade to poster-only when `deviceMemory <= 2` (alongside `prefers-reduced-motion`, `saveData`, and `2g`/`slow-2g`).
   - Debounce `IntersectionObserver` / `visibilitychange` play/pause transitions (`100 ms`) to prevent rapid play/pause cycling during scroll.
4. **`src/components/marketing/DeviceShowcase.tsx`:** Add `overflow-hidden` on `.device-showcase-backdrop` `<svg>` so decorative arcs/ellipses never extend outside the stage bounds.
5. **`src/components/layout/Navbar.tsx`:** Close the mobile navigation drawer on `Escape` and when transitioning across the `1024px` (`lg`) breakpoint.
