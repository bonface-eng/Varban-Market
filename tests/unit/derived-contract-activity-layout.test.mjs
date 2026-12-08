import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const signup = read("../../src/app/register/RegisterClient.tsx");
const derived = read("../../src/app/client/derived-terminal/page.tsx");
const mobile = read("../../src/components/terminal/MobileDerivedTerminal.tsx");

test("signup registration is form-only without promotional artwork", () => {
  assert.doesNotMatch(signup, /<aside|\/assets\/laptop\.png|registerHero|registerSubtitle|InstitutionalGlobe/);
  assert.match(signup, /Registration is intentionally form-only/);
});

test("desktop derived terminal places contract activity in a resizable panel below the chart", () => {
  const chartPanel = derived.indexOf('id="tour-derived-chart"');
  const activityPanel = derived.indexOf('id="tour-derived-activity"');
  const orderControls = derived.indexOf('id="tour-derived-order-controls"');
  assert.ok(chartPanel >= 0 && activityPanel > chartPanel);
  assert.ok(derived.lastIndexOf('<ResizablePanelGroup direction="vertical"', chartPanel) >= 0);
  assert.ok(activityPanel < orderControls);
  assert.match(derived, /direction="vertical"[\s\S]{0,2600}id="tour-derived-activity"/);
});

test("mobile Derived keeps chart focused and moves contract activity into Orders", () => {
  assert.match(mobile, /id="tour-derived-mobile-chart" className="[^"]*overflow-y-auto/);
  assert.doesNotMatch(mobile, /tour-derived-mobile-activity/);
  assert.match(mobile, /activeView === 'ORDERS'/);
  assert.match(mobile, /Contract activity · open and settled/);
  assert.match(mobile, /rows\.positions\.map/);
  assert.match(mobile, /rows\.history\.map/);
  assert.match(mobile, /tour-derived-mobile-orders/);
  assert.match(mobile, /handleClosePosition\(pos\.id\)/);
});
