import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Derived chart appearance exposes three controlled design presets", () => {
  const source = read("../../src/app/lib/derived-chart-appearance.ts");
  for (const id of ["institutional", "terminal-dark", "precision-line"]) assert.ok(source.includes(id));
  assert.ok(source.includes('theme: "dark"'));
  assert.ok(source.includes('chartType: "line"'));
});

test("Derived chart settings are published through PIN-protected admin API and audited", () => {
  const route = read("../../src/app/api/admin/derived-chart-appearance/route.ts");
  assert.ok(route.includes("verifyAdmin(req)"));
  assert.ok(route.includes("isDerivedChartDesignId(body.designId)"));
  assert.ok(route.includes("setAdminDocument"));
  assert.ok(route.includes("DERIVED_CHART_APPEARANCE_PUBLISHED"));
});

test("Both desktop and mobile Derived charts consume the published appearance", () => {
  const desktop = read("../../src/app/client/derived-terminal/page.tsx");
  const mobile = read("../../src/components/terminal/MobileDerivedTerminal.tsx");
  const chart = read("../../src/components/terminal/SyntheticChart.tsx");
  assert.ok(desktop.includes("/api/derived/chart-appearance"));
  assert.ok(desktop.includes("appearance={chartAppearance}"));
  assert.ok(mobile.includes("appearance={chartAppearance}"));
  assert.ok(chart.includes("chartType={activeDesign.chartType}"));
  assert.ok(chart.includes("settings={{ theme: activeDesign.theme, lang: \"en\" }}"));
});

test("Admin chart preview is explicitly separated from live market data", () => {
  const page = read("../../src/app/admin/derived-chart-design/page.tsx");
  assert.ok(page.includes("Sample preview · not live prices"));
  assert.ok(page.includes("Admin preview"));
  assert.ok(page.includes("Publish design"));
});
