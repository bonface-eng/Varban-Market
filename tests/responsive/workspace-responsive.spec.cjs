const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const widths = [
  { name: "mobile-320", width: 320, height: 720 },
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "tablet-1024", width: 1024, height: 768 },
  { name: "desktop-1280", width: 1280, height: 900 },
  { name: "desktop-1440", width: 1440, height: 1000 },
];

const publicRoutes = [
  "/", "/markets", "/markets/forex", "/markets/commodities",
  "/markets/heatmaps", "/markets/research", "/markets/screener",
  "/how-it-works", "/how-it-works/payments", "/technology", "/about",
  "/about/careers", "/about/contact", "/about/licenses", "/about/press",
  "/protection", "/contact", "/risk-disclosure", "/help",
  "/help/derived", "/help/kyc", "/help/markets", "/help/referral",
  "/help/security", "/help/terminal", "/help/vaults",
  "/accounts/demo", "/accounts/standard", "/accounts/professional",
  "/platforms/mobile", "/platforms/desktop", "/platforms/desktop/install",
  "/platforms/vps", "/terms", "/terms/aml-kyc", "/terms/complaints",
  "/terms/fees", "/terms/market-data", "/terms/order-execution",
  "/terms/privacy", "/terms/risk-disclosure", "/terms/trading-rules",
  "/news", "/login", "/register", "/forgot-password",
];

const touchScrollRoutes = [
  "/", "/markets", "/accounts/professional", "/terms/risk-disclosure", "/protection",
];

const protectedRoutes = [
  "/client/dashboard", "/client/terminal", "/client/derived-terminal",
  "/client/derived-history", "/client/automations", "/client/bots",
  "/client/news", "/client/calendar", "/client/markets",
  "/client/markets/heatmaps", "/client/markets/screener",
  "/client/exchange", "/client/vps", "/client/vps/setup", "/client/vps/billing", "/client/portfolio",
  "/client/positions", "/client/orders", "/client/history",
  "/client/watchlist", "/client/wallet", "/client/account",
  "/client/referral", "/admin", "/admin/users", "/admin/kyc-approvals",
  "/admin/deposits", "/admin/withdrawals", "/admin/transactions",
  "/admin/markets", "/admin/synthetic-markets", "/admin/audit-logs",
  "/admin/storage", "/admin/automation-pricing", "/admin/settings", "/admin/security", "/admin/ai",
  "/admin/inbox", "/admin/articles", "/admin/certificates",
  "/account", "/bots", "/calendar", "/complete-profile", "/dashboard",
  "/deposit", "/history", "/notifications", "/orders", "/portfolio",
  "/positions", "/referral", "/security", "/terminal", "/transactions",
  "/verification", "/vps", "/wallet", "/watchlist", "/withdraw",
];

async function verifyMobileTouchScroll(page) {
  const initial = await page.evaluate(() => {
    const surface = document.querySelector("[data-public-page-scroll]") || document.scrollingElement || document.documentElement;
    surface.scrollTop = 0;
    return {
      maxScroll: Math.max(0, surface.scrollHeight - surface.clientHeight),
      width: window.innerWidth,
      height: window.innerHeight,
      surface: surface.getAttribute?.("data-public-page-scroll") !== null ? "public-page-viewport" : surface.tagName?.toLowerCase(),
    };
  });
  if (initial.maxScroll <= 2) return { ...initial, scrollTop: 0 };

  const client = await page.context().newCDPSession(page);
  const x = Math.round(initial.width / 2);
  const startY = Math.round(initial.height * 0.82);
  const points = (y) => [{ id: 1, x, y, radiusX: 4, radiusY: 4, force: 1 }];
  try {
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(startY) });
    for (const y of [startY - 90, startY - 180, startY - 270]) {
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(y) });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(250);
    return {
      ...initial,
      scrollTop: await page.evaluate(() => {
        const surface = document.querySelector("[data-public-page-scroll]") || document.scrollingElement || document.documentElement;
        return surface.scrollTop;
      }),
    };
  } finally {
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: false }).catch(() => {});
    await client.detach();
  }
}

async function inspectResponsiveLayout(page, width, route, testInfo) {
  await page.setViewportSize({ width: width.width, height: width.height });
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await page.locator("body").waitFor({ state: "visible" });
  await page.locator("[data-public-page-scroll]").waitFor({ state: "visible" });
  await page.waitForTimeout(350);

  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const visible = (el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" &&
        Number(style.opacity) !== 0 && rect.width > 0 && rect.height > 0;
    };
    const controls = [...document.querySelectorAll(
      'input:not([type="hidden"]), textarea, select, [contenteditable="true"], [role="textbox"]'
    )].filter(visible).map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type"),
      fontSize: parseFloat(getComputedStyle(el).fontSize),
    }));
    const wideElements = [...document.querySelectorAll("body *")].filter(visible)
      .map((el) => ({ tag: el.tagName.toLowerCase(), className: String(el.className || "").slice(0, 100),
        left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right) }))
      .filter((el) => el.left < -1 || el.right > window.innerWidth + 1).slice(0, 12);
    return {
      viewportWidth: window.innerWidth,
      documentWidth: Math.max(doc.scrollWidth, body.scrollWidth),
      horizontalOverflow: Math.max(doc.scrollWidth, body.scrollWidth) > window.innerWidth + 1,
      controls,
      wideElements,
      visualViewportHeight: window.visualViewport?.height ?? window.innerHeight,
      documentScrollHeight: (document.scrollingElement || doc).scrollHeight,
      documentClientHeight: (document.scrollingElement || doc).clientHeight,
      documentOverflowY: getComputedStyle(doc).overflowY,
      bodyOverflowY: getComputedStyle(body).overflowY,
      documentOverflowX: getComputedStyle(doc).overflowX,
      bodyOverflowX: getComputedStyle(body).overflowX,
      htmlTouchAction: getComputedStyle(doc).touchAction,
      bodyTouchAction: getComputedStyle(body).touchAction,
      publicScrollSurface: (() => {
        const surface = document.querySelector("[data-public-page-scroll]");
        if (!surface) return null;
        const style = getComputedStyle(surface);
        return {
          overflowY: style.overflowY,
          touchAction: style.touchAction,
          scrollHeight: surface.scrollHeight,
          clientHeight: surface.clientHeight,
          maxScroll: Math.max(0, surface.scrollHeight - surface.clientHeight),
        };
      })(),
      nestedScrollSurfaces: [...body.querySelectorAll("*")].filter((el) => {
        const style = getComputedStyle(el);
        const isModalContent = el.closest('[role="dialog"], [aria-modal="true"]');
        return !isModalContent && /auto|scroll/.test(style.overflowY) &&
          el.scrollHeight > el.clientHeight + 2;
      }).map((el) => ({
        tag: el.tagName.toLowerCase(),
        className: String(el.className || "").slice(0, 100),
        overflowY: getComputedStyle(el).overflowY,
      })),
      scrollSurfaces: [document.scrollingElement || doc, ...body.querySelectorAll("*")].filter((el, index, all) => {
        if (!el || all.indexOf(el) !== index) return false;
        const style = getComputedStyle(el);
        return (el === doc.scrollingElement || /auto|scroll/.test(style.overflowY)) &&
          el.scrollHeight > el.clientHeight + 2;
      }).map((el) => {
        const original = el.scrollTop;
        const maxScroll = el.scrollHeight - el.clientHeight;
        el.scrollTop = maxScroll;
        const reachedBottom = el.scrollTop >= maxScroll - 2;
        el.scrollTop = original;
        return { tag: el.tagName?.toLowerCase() || "document", maxScroll, reachedBottom };
      }),
      dialogBoundsViolations: [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')]
        .filter(visible).map((el) => {
          const rect = el.getBoundingClientRect();
          return { left: Math.round(rect.left), top: Math.round(rect.top),
            right: Math.round(rect.right), bottom: Math.round(rect.bottom) };
        }).filter((rect) => rect.left < -1 || rect.top < -1 ||
          rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1),
      pageTitle: document.title,
    };
  });

  const output = testInfo.outputPath(`responsive-${width.name}.png`);
  await page.screenshot({ path: output, fullPage: true, animations: "disabled" });
  await testInfo.attach(`${route.replace(/[^a-z0-9]+/gi, "-")}-${width.name}`, {
    path: output,
    contentType: "image/png",
  });
  return metrics;
}

test.describe("Responsive public and authentication pages", () => {
  for (const route of publicRoutes) {
    test(`${route} fits mobile, tablet and desktop viewports`, async ({ page }, testInfo) => {
      for (const width of widths) {
        const metrics = await inspectResponsiveLayout(page, width, route, testInfo);
        if (touchScrollRoutes.includes(route) && [320, 360, 390, 430].includes(width.width)) {
          const touch = await verifyMobileTouchScroll(page);
          if (touch.maxScroll > 2) {
            expect(touch.scrollTop, `${route} did not respond to an upward mobile touch swipe`)
              .toBeGreaterThan(0);
          }
        }
        expect(metrics.horizontalOverflow,
          `${route} overflows at ${width.width}px: ${JSON.stringify(metrics.wideElements)}`
        ).toBe(false);
        expect(metrics.visualViewportHeight).toBeGreaterThan(0);
        expect(metrics.publicScrollSurface, `${route} must render the dedicated public scroll viewport`).not.toBeNull();
        expect(metrics.publicScrollSurface.overflowY).toBe("auto");
        expect(metrics.publicScrollSurface.touchAction).toContain("pan-y");
        expect(metrics.bodyOverflowY).toBe("hidden");
        expect(metrics.documentOverflowY).toBe("hidden");
        expect(metrics.scrollSurfaces.every((surface) => surface.reachedBottom),
          `${route} has a vertical scroll region that cannot reach its bottom: ${JSON.stringify(metrics.scrollSurfaces)}`
        ).toBe(true);
        expect(metrics.dialogBoundsViolations,
          `${route} has a dialog outside the visible viewport: ${JSON.stringify(metrics.dialogBoundsViolations)}`
        ).toEqual([]);
        if (width.width < 768 && ["/login", "/register", "/forgot-password"].includes(route)) {
          expect(metrics.nestedScrollSurfaces.every((surface) =>
            String(surface.className).includes("public-page-viewport")
          ), `${route} created an unexpected nested touch-scroll surface: ${JSON.stringify(metrics.nestedScrollSurfaces)}`
          ).toBe(true);
          for (const control of metrics.controls) {
            expect(control.fontSize,
              `${route} has a mobile input below 16px (${control.tag}): iOS may zoom on focus`
            ).toBeGreaterThanOrEqual(16);
          }
        }
      }
    });
  }
});

test.describe("Authenticated route access and guest shell", () => {
  for (const route of protectedRoutes) {
    test(`${route} is gated for guests and remains viewport-safe`, async ({ page }, testInfo) => {
      for (const width of widths) {
        const metrics = await inspectResponsiveLayout(page, width, route, testInfo);
        expect(metrics.horizontalOverflow,
          `${route} overflows at ${width.width}px`
        ).toBe(false);
        const current = new URL(page.url());
        const gated = current.pathname === "/login" || current.pathname === "/register";
        expect(gated || current.pathname === route,
          `${route} redirected to an unexpected destination: ${current.pathname}`
        ).toBe(true);
      }
    });
  }
});
