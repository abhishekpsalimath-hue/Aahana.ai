import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const ledger = await readFile(new URL("docs/AAHANA_500_TASK_MASTER_LEDGER_V1_2026-12-17.md", root), "utf8");

function readTaskRows(markdown) {
  return markdown.split("\n")
    .filter((line) => /^\| `[A-Z]{2,3}-\d{3}` \|/.test(line))
    .map((line) => {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      assert.equal(cells.length, 7, "every master record must contain all seven columns");
      return {
        id: cells[0].replaceAll("`", ""),
        workstream: cells[1],
        priority: cells[2],
        acceptance: cells[3],
        sourcePaths: cells[4],
        dependencies: cells[5],
        status: cells[6],
      };
    });
}

test("canonical master ledger contains exactly 500 unique task IDs in the founder allocation", () => {
  const records = readTaskRows(ledger);
  assert.equal(records.length, 500);
  assert.equal(new Set(records.map((record) => record.id)).size, 500);

  const expected = new Map([
    ["Student Mode", 60],
    ["Core Assistant", 44],
    ["Files and documents", 44],
    ["Creative Intelligence", 44],
    ["Multilingual and voice", 44],
    ["Aahana self-build", 44],
    ["Assistance Experience", 44],
    ["Universe", 44],
    ["Sign-in and Account", 44],
    ["Aahana Flow", 44],
    ["Aahana Shield", 44],
  ]);
  const actual = new Map();
  for (const record of records) actual.set(record.workstream, (actual.get(record.workstream) || 0) + 1);
  assert.deepEqual(actual, expected);
});

test("every task has measurable acceptance, source paths, dependencies and an explicit status", () => {
  const records = readTaskRows(ledger);
  for (const record of records) {
    assert.match(record.id, /^[A-Z]{2,3}-\d{3}$/);
    assert.match(record.priority, /^P[123]$/);
    assert.ok(record.acceptance.length >= 30, record.id + " needs measurable acceptance criteria");
    assert.ok(record.sourcePaths.length > 0, record.id + " needs source paths");
    assert.ok(record.dependencies.length > 0, record.id + " needs dependencies/conflict key");
    assert.ok(record.status.length > 0, record.id + " needs status/evidence/next action");
  }
});

test("master ledger preserves safety boundaries and records only the verified production release", () => {
  assert.match(ledger, /Student Mode.*protected/i);
  assert.match(ledger, /worker remains disabled/i);
  assert.match(ledger, /Flow remains dry-run\/review-request-only/i);
  assert.match(ledger, /Shield remains evidence\/independent-review-only/i);
  assert.match(ledger, /Universe is not founder-accepted/i);
  const records = readTaskRows(ledger);
  const productionReleased = records.filter((record) => /production-released/i.test(record.status));
  assert.deepEqual(productionReleased.map((record) => record.id).sort(), ["CI-008", "FD-015", "FD-027", "UN-021"]);
  assert.equal(records.filter((record) => /CI-tested/i.test(record.status)).length, 12);
});
