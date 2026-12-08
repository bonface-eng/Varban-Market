import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sidebar = readFileSync("src/components/layout/AuthedSidebar.tsx", "utf8");
const standard = readFileSync("src/app/client/terminal/page.tsx", "utf8");
const derived = readFileSync("src/app/client/derived-terminal/page.tsx", "utf8");

test("desktop sidebar labels expand with the shared hover and keyboard-focus group", () => {
  assert.match(sidebar, /group-hover\/sidebar:max-w-\[190px\]/);
  assert.match(sidebar, /group-hover\/sidebar:opacity-100/);
  assert.match(sidebar, /group-focus-within\/sidebar:max-w-\[190px\]/);
  assert.match(sidebar, /group-focus-within\/sidebar:opacity-100/);
});

test("desktop sidebar section headings become visible on hover and keyboard focus", () => {
  assert.match(sidebar, /group-hover\/sidebar:block/);
  assert.match(sidebar, /group-focus-within\/sidebar:block/);
});

test("both desktop trading terminals provide the named sidebar expansion group", () => {
  for (const [name, page] of [["Standard", standard], ["Derived", derived]]) {
    assert.match(page, /group\/sidebar[^"]*hover:w-64[^"]*focus-within:w-64/, name + " sidebar must expand on hover and keyboard focus");
    assert.match(page, /<AuthedSidebar/, name + " terminal must render the shared sidebar");
  }
});
