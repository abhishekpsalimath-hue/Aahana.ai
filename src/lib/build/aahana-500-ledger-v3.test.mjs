import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const ledger = await readFile(
  new URL("docs/AAHANA_500_TASK_MASTER_LEDGER_V3_2026-12-19.md", root),
  "utf8",
);

function readTaskRows(markdown) {
  return markdown.split("\n")
    .filter((line) => line.startsWith("| `") && line.split("|").length === 14)
    .map((line) => {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      assert.equal(cells.length, 12, "every task row must retain all twelve canonical fields");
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

const records = readTaskRows(ledger);

test("V3 contains exactly 500 unique stable task IDs in the approved allocation", () => {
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
  for (const record of records) {
    actual.set(record.workstream, (actual.get(record.workstream) || 0) + 1);
  }
  assert.deepEqual(actual, expected);
});

test("all V3 records preserve canonical fields and allowed lifecycle statuses", () => {
  for (const record of records) {
    assert.match(record.id, /^[A-Z]{2,3}-[0-9]{3}$/);
    assert.equal(record.owner, "Aahana engineering", record.id);
    assert.match(record.priority, /^P[123]$/, record.id);
    assert.ok(record.acceptance.length >= 30, record.id);
    assert.ok(record.sourcePaths.length > 0, record.id);
    assert.ok(record.dependencies.length > 0, record.id);
    assert.ok(
      ["proposed", "implemented (draft PR)", "implemented (main)", "CI-tested", "production-released"].includes(record.status),
      record.id,
    );
    assert.ok(record.branchCommit.length > 0, record.id);
    assert.ok(record.evidence.length > 0, record.id);
    assert.ok(record.blocker.length > 0, record.id);
    assert.ok(record.nextAction.length > 0, record.id);
  }
});

test("V3 status totals match the reconciled evidence snapshot", () => {
  const totals = new Map();
  for (const record of records) totals.set(record.status, (totals.get(record.status) || 0) + 1);
  assert.deepEqual(Object.fromEntries([...totals].sort()), {
    "CI-tested": 30,
    "implemented (draft PR)": 7,
    "implemented (main)": 1,
    "production-released": 9,
    proposed: 453,
  });
});

test("new Student Mode candidates point to the exact draft PR heads and receive no CI credit", () => {
  const expected = new Map([
    ["STU-004", ["PR #702", "17fcbda10a729b306cbf988eb83b9c93f9a24f9b"]],
    ["STU-005", ["PR #705", "5bcaba5fec82a8320afb44e6d09de30470eac6a6"]],
    ["STU-010", ["PR #704", "9f04cfc5f4356fe153d77efdcb743796e2c20cc2"]],
  ]);
  for (const [id, [pr, sha]] of expected) {
    const record = records.find((item) => item.id === id);
    assert.ok(record, id);
    assert.equal(record.status, "implemented (draft PR)");
    assert.ok(record.branchCommit.includes(pr), id);
    assert.ok(record.branchCommit.includes(sha), id);
    assert.match(record.evidence, /No exact-head GitHub Actions runs/, id);
    assert.doesNotMatch(record.evidence, /CI passed|CI-tested/i, id);
  }
});

test("V3 retains prior production release evidence and protected execution boundaries", () => {
  const released = records
    .filter((record) => record.status === "production-released")
    .map((record) => record.id)
    .sort();
  assert.deepEqual(released, [
    "CI-008", "FD-015", "FD-017", "FD-018", "FD-021",
    "FD-023", "FD-026", "FD-027", "UN-021",
  ]);
  for (const phrase of [
    "Student Mode",
    "worker remains disabled",
    "Flow remains dry-run/review-request-only",
    "Shield remains evidence/independent-review-only",
    "Universe is not founder-accepted",
    "no deployment retry was made",
  ]) assert.ok(ledger.includes(phrase), "missing safety/evidence boundary: " + phrase);
});

test("Core Assistant CA-001 through CA-004 carry current exact-head CI evidence without preview acceptance credit", () => {
  const expected = new Map([
    ["CA-001", ["PR #713", "9acfb417674bf8ba726ebe460ad3b5bf0ef6f1ea"]],
    ["CA-002", ["PR #713", "9acfb417674bf8ba726ebe460ad3b5bf0ef6f1ea"]],
    ["CA-003", ["PR #713", "9acfb417674bf8ba726ebe460ad3b5bf0ef6f1ea"]],
    ["CA-004", ["PR #713", "9acfb417674bf8ba726ebe460ad3b5bf0ef6f1ea"]],
    ["CA-005", ["PR #714", "183b090a9554ab5ba285b240d46792ff56368f03"]],
    ["CA-007", ["PR #717", "a21c81f951f5e4d292f0a582fad3bd0ff0dd3d12"]],
  ]);
  for (const [id, [pr, sha]] of expected) {
    const record = records.find((item) => item.id === id);
    assert.ok(record, id);
    assert.equal(record.status, "CI-tested", id);
    assert.ok(record.branchCommit.includes(pr), id);
    assert.ok(record.branchCommit.includes(sha), id);
    assert.match(record.evidence, /(?:exact-head GitHub Actions .* passed|exact-head interactive experience lab run #\d+ passed)/i, id);
    assert.match(record.blocker, /Independent review/i, id);
    if (id === "CA-001" || id === "CA-002" || id === "CA-003" || id === "CA-004") {
      assert.match(record.evidence, /Preview blocked by account daily deployment limit/i, id);
      assert.match(record.blocker, /READY Preview/i, id);
    } else if (id === "CA-005") {
      assert.match(record.evidence, /Preview READY/i, id);
    } else {
      assert.match(record.evidence, /run #50507481515 passed/i, id);
      assert.match(record.blocker, /Preview/i, id);
      assert.doesNotMatch(record.evidence, /Preview READY|production released/i, id);
    }
    assert.doesNotMatch(record.evidence, /authenticated acceptance passed|production released/i, id);
  }
});

test("Core Assistant CA-006 records CI-tested status without claiming a blocked preview", () => {
  const record = records.find((item) => item.id === "CA-006");
  assert.ok(record);
  assert.equal(record.status, "CI-tested");
  assert.ok(record.branchCommit.includes("PR #716"));
  assert.ok(record.branchCommit.includes("1c18493816c485e90de185ea7a984d9a3f46047c"));
  assert.match(record.evidence, /run #50506354556 passed/i);
  assert.match(record.evidence, /Preview blocked by account build-rate-limit/i);
  assert.match(record.blocker, /READY Preview/i);
  assert.doesNotMatch(record.evidence, /Preview READY|production released/i);
});


test("Core Assistant CA-012 records exact-head coverage for all supported scripts", () => {
  const record = records.find((item) => item.id === "CA-012");
  assert.ok(record);
  assert.equal(record.status, "CI-tested");
  assert.ok(record.branchCommit.includes("PR #720"));
  assert.ok(record.branchCommit.includes("674f514616dde03bf2b9401c80ece69cca98f3c0"));
  assert.match(record.evidence, /all 30 declared supported script labels/i);
  assert.match(record.evidence, /run #50516057211 .* and .* run #50516057227 passed/i);
  assert.match(record.blocker, /READY Preview.*independent review/i);
  assert.doesNotMatch(record.evidence, /Preview READY|production released/i);
});

test("Core Assistant CA-008 records a draft implementation without claiming CI or preview acceptance", () => {
  const record = records.find((item) => item.id === "CA-008");
  assert.ok(record);
  assert.equal(record.status, "implemented (draft PR)");
  assert.ok(record.branchCommit.includes("PR #719"));
  assert.ok(record.branchCommit.includes("bd9d5604ff447ca88685013733ea8bf9ca8bab65"));
  assert.match(record.evidence, /exact-head GitHub Actions runs #50510115571 .* and #50510115542 .* completed successfully/i);
  assert.match(record.blocker, /READY Preview.*independent review/i);
  assert.doesNotMatch(record.evidence, /Preview READY|production released/i);
});
