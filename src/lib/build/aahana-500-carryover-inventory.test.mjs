import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const inventoryUrl = new URL("../../../docs/AAHANA_500_LEGACY_CARRYOVER_INVENTORY_V1.json", import.meta.url);

test("legacy carryover inventory preserves exactly 100 unique, explicitly unreviewed candidates", async () => {
  const inventory = JSON.parse(await readFile(inventoryUrl, "utf8"));
  assert.equal(inventory.schema_version, 1);
  assert.equal(inventory.record_count, 100);
  assert.equal(inventory.unique_id_count, 100);
  assert.equal(inventory.records.length, 100);
  assert.equal(new Set(inventory.records.map((record) => record.legacy_id)).size, 100);
  assert.ok(inventory.records.every((record) => record.carryover_status === "unreviewed_candidate"));
  assert.ok(inventory.records.every((record) => record.source_file && Number.isInteger(record.source_line)));
  assert.ok(inventory.records.every((record) => record.original_fields["Measurable acceptance criteria"]));
  assert.ok(inventory.records.every((record) => record.original_fields["Dependencies / conflict key"]));
  assert.ok(inventory.records.every((record) => record.original_fields["Remaining blocker"]));
  assert.ok(inventory.records.every((record) => record.original_fields["Next action"]));
});

test("legacy candidate workstream totals reconcile to the 100 source rows", async () => {
  const inventory = JSON.parse(await readFile(inventoryUrl, "utf8"));
  assert.deepEqual(inventory.workstream_counts, {
    "Creative Intelligence": 14,
    "Sign-in and account journeys": 10,
    "Core Assistant": 9,
    "Files and documents": 12,
    "Multilingual and voice": 10,
    "Aahana self-build": 9,
    "Assistance experience": 10,
    "Universe": 8,
    "Aahana Flow": 9,
    "Aahana Shield": 9,
  });
  assert.equal(Object.values(inventory.workstream_counts).reduce((sum, count) => sum + count, 0), 100);
  assert.ok(inventory.purpose.includes("not the canonical 500-task ledger"));
});
