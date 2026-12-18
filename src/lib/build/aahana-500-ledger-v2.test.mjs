import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const ledger = await readFile(new URL("docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md", root), "utf8");

function readTaskRows(markdown) {
  return markdown.split("\n")
    .filter((line) => line.startsWith("| `") && line.split("|").length === 14)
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

test("V2 ledger preserves exactly 500 unique IDs and the founder allocation", () => {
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

test("every task retains measurable criteria, source paths, dependencies and evidence fields", () => {
  for (const record of readTaskRows(ledger)) {
    assert.match(record.id, /^[A-Z]{2,3}-[0-9]{3}$/);
    assert.match(record.priority, /^P[123]$/);
    assert.equal(record.owner, "Aahana engineering");
    assert.ok(record.acceptance.length >= 30, record.id);
    assert.ok(record.sourcePaths.length > 0, record.id);
    assert.ok(record.dependencies.length > 0, record.id);
    assert.ok(["proposed", "implemented (draft PR)", "CI-tested", "production-released"].includes(record.status), record.id);
    assert.ok(record.branchCommit.length > 0, record.id);
    assert.ok(record.evidence.length > 0, record.id);
    assert.ok(record.blocker.length > 0, record.id);
    assert.ok(record.nextAction.length > 0, record.id);
  }
});

test("V2 candidate overlays identify the exact three current-main draft PR heads", () => {
  const records = readTaskRows(ledger);
  const expected = new Map([
    ["STU-003", ["PR #695", "6b1a6f213a2deacff46e1809086ad67f8191d8b9"]],
    ["STU-009", ["PR #696", "6fa34fbe580a5ce09b26589a452e81ef29c0c8d8"]],
    ["STU-014", ["PR #697", "e93ba2cfd2fbe8838c9cc44afec78508e6accf8c"]],
  ]);
  for (const [id, [pr, sha]] of expected) {
    const record = records.find((item) => item.id === id);
    assert.equal(record.status, "implemented (draft PR)");
    assert.ok(record.branchCommit.includes(pr));
    assert.ok(record.branchCommit.includes(sha));
    assert.ok(record.evidence.includes("No exact-head GitHub Actions runs"));
    assert.ok(record.blocker.includes("independent review pending"));
  }
  assert.equal(records.filter((record) => record.status === "proposed").length, 466);
  assert.equal(records.filter((record) => record.status === "implemented (draft PR)").length, 3);
  assert.equal(records.filter((record) => record.status === "CI-tested").length, 22);
  assert.equal(records.filter((record) => record.status === "production-released").length, 9);
});

test("V2 preserves production release evidence and all safety boundaries", () => {
  const records = readTaskRows(ledger);
  const released = records.filter((record) => record.status === "production-released").map((record) => record.id).sort();
  assert.deepEqual(released, ["CI-008", "FD-015", "FD-017", "FD-018", "FD-021", "FD-023", "FD-026", "FD-027", "UN-021"]);
  for (const phrase of [
    "Student Mode",
    "worker remains disabled",
    "Flow remains dry-run/review-request-only",
    "Shield remains evidence/independent-review-only",
    "Universe is not founder-accepted",
    "No deployment retry was made",
  ]) assert.ok(ledger.includes(phrase), "missing safety or evidence phrase: " + phrase);
});
