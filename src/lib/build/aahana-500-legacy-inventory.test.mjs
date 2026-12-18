import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const inventoryUrl = new URL("docs/AAHANA_500_LEGACY_CARRYOVER_INVENTORY_V1.json", root);
const requiredFields = [
  "Stable ID", "Workstream", "Owner", "Priority", "Measurable acceptance criteria",
  "Dependencies / conflict key", "Status", "Branch / PR / commit",
  "Exact-head test/build evidence", "Remaining blocker", "Next action",
];

function parseRow(line) {
  return line.split("|").slice(1, -1).map((cell) => cell.trim());
}

test("legacy carryover inventory preserves exactly 100 unique active and reserve records", async () => {
  const inventory = JSON.parse(await readFile(inventoryUrl, "utf8"));
  assert.equal(inventory.schema_version, 1);
  assert.equal(inventory.record_count, 100);
  assert.equal(inventory.unique_id_count, 100);
  assert.equal(inventory.records.length, 100);
  assert.equal(new Set(inventory.records.map((record) => record.legacy_id)).size, 100);
  assert.equal(inventory.acceptance_policy.includes("independently checked"), true);

  const sourceCache = new Map();
  const actualCounts = new Map();
  for (const record of inventory.records) {
    assert.match(record.legacy_id, /^[A-Z]+-\d{2}$/);
    assert.equal(record.carryover_status, "unreviewed_candidate");
    assert.ok(inventory.source_files.includes(record.source_file));
    for (const field of requiredFields) {
      assert.equal(typeof record.original_fields[field], "string", record.legacy_id + " missing " + field);
    }
    assert.equal(record.original_fields["Stable ID"], record.legacy_id);

    if (!sourceCache.has(record.source_file)) {
      sourceCache.set(record.source_file, (await readFile(new URL(record.source_file, root), "utf8")).split(/\r?\n/));
    }
    const lines = sourceCache.get(record.source_file);
    assert.ok(Number.isInteger(record.source_line) && record.source_line > 0);
    const sourceLine = lines[record.source_line - 1];
    assert.ok(sourceLine?.startsWith("|"), record.legacy_id + " source line must point to a table row");
    const headerLine = lines.find((line) => line.includes("| Stable ID | Workstream |"));
    assert.ok(headerLine, "source ledger header must exist");
    const headers = parseRow(headerLine);
    const cells = parseRow(sourceLine);
    const sourceRecord = Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
    assert.deepEqual(record.original_fields, sourceRecord, record.legacy_id + " must exactly match its source row");

    const workstream = record.original_fields.Workstream;
    actualCounts.set(workstream, (actualCounts.get(workstream) || 0) + 1);
  }
  assert.deepEqual(Object.fromEntries(actualCounts), inventory.workstream_counts);
  assert.equal([...actualCounts.values()].reduce((sum, count) => sum + count, 0), 100);
});

test("inventory does not silently certify carryover candidates as accepted or completed", async () => {
  const inventory = JSON.parse(await readFile(inventoryUrl, "utf8"));
  for (const record of inventory.records) {
    assert.equal(record.carryover_status, "unreviewed_candidate");
    assert.ok(record.original_fields.Status);
    assert.ok(record.original_fields["Exact-head test/build evidence"]);
    assert.ok(record.original_fields["Remaining blocker"]);
    assert.ok(record.original_fields["Next action"]);
  }
});
