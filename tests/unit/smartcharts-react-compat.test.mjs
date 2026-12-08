import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const packageJson = JSON.parse(
  await readFile(new URL("../../package.json", import.meta.url), "utf8")
);

test("Deriv SmartCharts uses the shared React 18 runtime", () => {
  assert.ok(packageJson.dependencies["@deriv-com/smartcharts-champion"]);

  // SmartCharts' published runtime currently expects the React internals
  // available in React 18. React 19 removes ReactCurrentOwner, which causes
  // the chart bundle to fail during module initialization.
  assert.equal(packageJson.dependencies.react, "18.3.1");
  assert.equal(packageJson.dependencies["react-dom"], "18.3.1");
  assert.equal(packageJson.devDependencies["@types/react"], "18.3.24");
  assert.equal(packageJson.devDependencies["@types/react-dom"], "18.3.7");
});
