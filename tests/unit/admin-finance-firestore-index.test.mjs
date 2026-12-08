import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("admin finance ledger has the required single-field collection-group timestamp indexes", async () => {
  const indexes = JSON.parse(await read("../../firestore.indexes.json"));
  const timestampOverride = indexes.fieldOverrides.find(
    (item) => item.collectionGroup === "transactions" && item.fieldPath === "timestamp"
  );
  assert.ok(timestampOverride, "transactions.timestamp must have an explicit field override");
  assert.ok(timestampOverride.indexes.some(
    (item) => item.order === "DESCENDING" && item.queryScope === "COLLECTION_GROUP"
  ), "finance overview orders the transactions collection group by timestamp descending");
  assert.ok(timestampOverride.indexes.some(
    (item) => item.order === "ASCENDING" && item.queryScope === "COLLECTION_GROUP"
  ), "retain ascending collection-group timestamp queries");
  assert.ok(timestampOverride.indexes.some(
    (item) => item.order === "DESCENDING" && item.queryScope === "COLLECTION"
  ), "retain descending per-collection timestamp queries");
  assert.ok(timestampOverride.indexes.some(
    (item) => item.order === "ASCENDING" && item.queryScope === "COLLECTION"
  ), "retain ascending per-collection timestamp queries");
});
