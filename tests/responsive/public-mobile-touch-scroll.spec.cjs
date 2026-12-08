const { test, expect } = require("@playwright/test");

const routes = [
  "/", "/markets", "/markets/commodities", "/markets/forex",
  "/technology", "/about", "/about/contact", "/help", "/terms",
  "/accounts/demo", "/accounts/standard", "/platforms/mobile",
  "/platforms/desktop", "/protection",
];

async function findDocumentOwnedTouchPoint(page) {
  return page.evaluate(() => {
    const root = document.scrollingElement || document.documentElement;
    if (root.scrollHeight <= root.clientHeight + 2) return null;

    const candidates = [];
    for (const y of [180, 260, 360, 460, 560, 660, 740]) {
      for (const x of [18, Math.round(innerWidth / 2), innerWidth - 18]) {
        if (y >= innerHeight - 12) continue;
        const target = document.elementFromPoint(x, y);
        if (!target) continue;
        let node = target;
        let blockedByNestedScroller = false;
        let insideFixedLayer = false;
        while (node && node !== document.documentElement) {
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          if ((style.overflowY === "auto" || style.overflowY === "scroll") &&
              node.scrollHeight > node.clientHeight + 2) {
            blockedByNestedScroller = true;
          }
          if (style.position === "fixed" || style.position === "sticky") {
            insideFixedLayer = true;
          }
          node = node.parentElement;
        }
        if (!blockedByNestedScroller && !insideFixedLayer) candidates.push({ x, y });
      }
    }
    return candidates[0] || null;
  });
}

async function swipeDocument(page, point) {
  const client = await page.context().newCDPSession(page);
  const touch = (x, y) => [{ id: 1, x, y, radiusX: 4, radiusY: 4, force: 1 }];
  try {
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: touch(point.x, point.y),
    });
    for (const y of [point.y - 70, point.y - 150, point.y - 230]) {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove", touchPoints: touch(point.x, y),
      });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(250);
  } finally {
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: false }).catch(() => {});
    await client.detach();
  }
}

test.describe("Public landing pages: document-owned mobile touch scrolling", () => {
  for (const route of routes) {
    test(`${route} scrolls from outside nested content on mobile`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.locator("body").waitFor({ state: "visible" });
      await page.waitForTimeout(350);

      const state = await page.evaluate(() => {
        const root = document.scrollingElement || document.documentElement;
        return {
          scrollHeight: root.scrollHeight,
          clientHeight: root.clientHeight,
          scrollTop: root.scrollTop,
          owner: document.scrollingElement?.tagName?.toLowerCase(),
          htmlOverflowY: getComputedStyle(document.documentElement).overflowY,
          bodyOverflowY: getComputedStyle(document.body).overflowY,
        };
      });

      if (state.scrollHeight <= state.clientHeight + 2) {
        test.skip(true, "This route has no vertical document overflow at the tested viewport.");
      }

      expect(state.owner, "The document element must own vertical scrolling").toBe("html");
      expect(state.htmlOverflowY).toBe("scroll");
      expect(state.bodyOverflowY).toBe("visible");

      const point = await findDocumentOwnedTouchPoint(page);
      expect(point, "Expected a touch point outside nested/fixed scroll surfaces").not.toBeNull();

      await page.evaluate(() => {
        (document.scrollingElement || document.documentElement).scrollTop = 0;
      });
      await swipeDocument(page, point);
      const scrollTop = await page.evaluate(
        () => (document.scrollingElement || document.documentElement).scrollTop
      );

      expect(scrollTop, `A touch swipe at (${point.x}, ${point.y}) did not scroll the page document`)
        .toBeGreaterThan(0);
    });
  }
});
