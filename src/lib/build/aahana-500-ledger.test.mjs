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
      assert.equal(cells.length, 12, "every master record must contain all twelve canonical fields");
      return {
        id: cells[0].replaceAll("`", ""),
        workstream: cells[1],
        owner: cells[2],
        priority: cells[3],
        acceptance: cells[4],
        sourcePaths: cells[5],
        dependencies: cells[6],
        status: cells[7],
        branchCommit: cells[8],
        evidence: cells[9],
        blocker: cells[10],
        nextAction: cells[11],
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
    assert.equal(record.owner, "Aahana engineering", record.id + " needs an owner");
    assert.ok(record.acceptance.length >= 30, record.id + " needs measurable acceptance criteria");
    assert.ok(record.sourcePaths.length > 0, record.id + " needs source paths");
    assert.ok(record.dependencies.length > 0, record.id + " needs dependencies/conflict key");
    assert.ok(["proposed", "CI-tested", "production-released"].includes(record.status), record.id + " needs a canonical status");
    assert.ok(record.branchCommit.length > 0, record.id + " needs branch/PR/commit or an explicit not-yet-implemented value");
    assert.ok(record.evidence.length > 0, record.id + " needs exact-head test/build evidence or an explicit none-yet value");
    assert.ok(record.blocker.length > 0, record.id + " needs blocker status");
    assert.ok(record.nextAction.length > 0, record.id + " needs a next action");
  }
});

test("master ledger preserves safety boundaries and records only the verified production release", () => {
  assert.match(ledger, /Student Mode.*protected/i);
  assert.match(ledger, /worker remains disabled/i);
  assert.match(ledger, /Flow remains dry-run\/review-request-only/i);
  assert.match(ledger, /Shield remains evidence\/independent-review-only/i);
  assert.match(ledger, /Universe is not founder-accepted/i);
  const records = readTaskRows(ledger);
  const productionReleased = records.filter((record) => record.status === "production-released");
  assert.deepEqual(productionReleased.map((record) => record.id).sort(), ["CI-008", "FD-015", "FD-017", "FD-018", "FD-021", "FD-023", "FD-026", "FD-027", "UN-021"]);
  assert.equal(records.filter((record) => record.status === "CI-tested").length, 20);
});
