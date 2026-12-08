const { test, expect } = require("@playwright/test");

const authState = process.env.AUTH_STORAGE_STATE_PATH;
const routes = [
  "/client/dashboard", "/client/terminal", "/client/derived-terminal",
  "/client/derived-history", "/client/automations", "/client/bots",
  "/client/news", "/client/calendar", "/client/markets",
  "/client/markets/heatmaps", "/client/markets/screener",
  "/client/exchange", "/client/vps", "/client/vps/setup", "/client/vps/billing", "/client/portfolio",
  "/client/positions", "/client/orders", "/client/history",
  "/client/watchlist", "/client/wallet", "/client/account",
  "/client/referral", "/admin", "/admin/users", "/admin/kyc-approvals",
  "/admin/deposits", "/admin/withdrawals", "/admin/transactions",
  "/admin/markets", "/admin/synthetic-markets", "/admin/derived-live", "/admin/standard-live", "/admin/audit-logs",
  "/admin/storage", "/admin/automation-pricing", "/admin/settings", "/admin/security", "/admin/ai",
  "/admin/inbox", "/admin/articles", "/admin/certificates",
];
const widths = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "tablet-1024", width: 1024, height: 768 },
  { name: "desktop-1280", width: 1280, height: 900 },
  { name: "desktop-1440", width: 1440, height: 1000 },
];

test.describe("Authenticated client and admin responsive pages", () => {
  test.skip(!authState, "Set AUTH_STORAGE_STATE_PATH to an authorized, short-lived Playwright storage-state file.");
  test.use({ storageState: authState || undefined });

  for (const route of routes) {
    test(`${route} renders without horizontal overflow at all target widths`, async ({ page }, testInfo) => {
      for (const width of widths) {
        await page.setViewportSize({ width: width.width, height: width.height });
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await page.locator("body").waitFor({ state: "visible" });
        await page.waitForTimeout(700);

        const currentPath = new URL(page.url()).pathname;
        expect(currentPath, `${route} was not accessible with the supplied auth state`).toBe(route);

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const body = document.body;
          const width = Math.max(doc.scrollWidth, body.scrollWidth);
          const offenders = [...document.querySelectorAll("body *")].filter((el) => {
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" &&
              rect.width > 0 && rect.height > 0 &&
              (rect.left < -1 || rect.right > innerWidth + 1);
          }).slice(0, 10).map((el) => ({
            tag: el.tagName.toLowerCase(),
            className: String(el.className || "").slice(0, 80),
          }));
          const scrollSurfaces = [document.scrollingElement || doc, ...body.querySelectorAll("*")].filter((el, index, all) => {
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
          });
          const dialogBoundsViolations = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')]
            .filter((el) => {
              const style = getComputedStyle(el);
              const rect = el.getBoundingClientRect();
              return style.display !== "none" && style.visibility !== "hidden" &&
                rect.width > 0 && rect.height > 0 &&
                (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1);
            });
          return { viewport: innerWidth, document: width, overflow: width > innerWidth + 1, offenders,
            visualViewportHeight: visualViewport?.height ?? innerHeight, scrollSurfaces, dialogBoundsViolations };
        });

        expect(metrics.overflow,
          `${route} overflow at ${width.width}px: ${JSON.stringify(metrics.offenders)}`
        ).toBe(false);
        expect(metrics.visualViewportHeight).toBeGreaterThan(0);
        expect(metrics.scrollSurfaces.every((surface) => surface.reachedBottom),
          `${route} has a vertical scroll region that cannot reach its bottom: ${JSON.stringify(metrics.scrollSurfaces)}`
        ).toBe(true);
        expect(metrics.dialogBoundsViolations,
          `${route} has a dialog outside the visible viewport`
        ).toHaveLength(0);

        const screenshot = testInfo.outputPath(`${width.name}.png`);
        await page.screenshot({ path: screenshot, fullPage: true, animations: "disabled" });
        await testInfo.attach(`${route.replace(/[^a-z0-9]+/gi, "-")}-${width.name}`, {
          path: screenshot,
          contentType: "image/png",
        });
      }
    });
  }
});
