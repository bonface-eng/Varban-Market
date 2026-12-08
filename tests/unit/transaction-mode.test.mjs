import test from "node:test";
import assert from "node:assert/strict";
import { filterTransactionsByMode } from "../../src/app/lib/transaction-mode.ts";

test("wallet activity only includes demo transactions in demo mode", () => {
  const rows = [
    { id: "real", isDemo: false },
    { id: "demo", isDemo: true },
    { id: "legacy", isDemo: undefined },
  ];
  assert.deepEqual(filterTransactionsByMode(rows, "DEMO").map((row) => row.id), ["demo"]);
});

test("wallet activity treats legacy untagged transactions as real", () => {
  const rows = [
    { id: "real", isDemo: false },
    { id: "demo", isDemo: true },
    { id: "legacy", isDemo: undefined },
  ];
  assert.deepEqual(filterTransactionsByMode(rows, "REAL").map((row) => row.id), ["real", "legacy"]);
});
