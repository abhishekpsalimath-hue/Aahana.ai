import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const ledger = await readFile(
  new URL("docs/AAHANA_500_TASK_MASTER_LEDGER_V4_2026-12-20.md", root),
  "utf8",
);

function readRows(markdown) {
  return markdown.split("\n")
    .filter((line) => line.startsWith("| `") && line.split("|").length === 14)
    .map((line) => {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      assert.equal(cells.length, 12);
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

const records = readRows(ledger);

test("V4 preserves exactly 500 unique stable IDs and the founder's 11-workstream allocation", () => {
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

test("every V4 record retains all canonical assignment and evidence fields", () => {
  for (const record of records) {
    assert.match(record.id, /^[A-Z]{2,3}-[0-9]{3}$/);
    assert.equal(record.owner, "Aahana engineering", record.id);
    assert.match(record.priority, /^P[123]$/, record.id);
    assert.ok(record.acceptance.length >= 30, record.id);
    assert.ok(record.sourcePaths.length > 0, record.id);
    assert.ok(record.dependencies.length > 0, record.id);
    assert.ok(["proposed", "implemented (draft PR)", "implemented (main)", "CI-tested", "preview-verified", "browser/device-verified", "production-released"].includes(record.status), record.id);
    assert.ok(record.branchCommit.length > 0, record.id);
    assert.ok(record.evidence.length > 0, record.id);
    assert.ok(record.blocker.length > 0, record.id);
    assert.ok(record.nextAction.length > 0, record.id);
  }
});

test("V4 task-row status totals are reconciled to the 500-record allocation", () => {
  const totals = new Map();
  for (const record of records) totals.set(record.status, (totals.get(record.status) || 0) + 1);
  assert.deepEqual(Object.fromEntries([...totals].sort()), {
    "CI-tested": 34,
    "implemented (draft PR)": 8,
    "implemented (main)": 1,
    "production-released": 10,
    proposed: 447,
  });
});

test("CI-013 is production-released only with merged code and matching production deployment evidence", () => {
  const record = records.find((item) => item.id === "CI-013");
  assert.ok(record);
  assert.equal(record.status, "production-released");
  assert.ok(record.branchCommit.includes("PR #563"));
  assert.ok(record.branchCommit.includes("c051afe61ef670a7eaf8954f2c86efe70e471e5f"));
  assert.match(record.evidence, /49828152001/);
  assert.match(record.evidence, /49828151610/);
  assert.match(record.evidence, /dpl_8FGic6xG449ArihnXJZrcvuqTjXN/);
  assert.match(record.evidence, /aahana-ai\.vercel\.app/);
  assert.match(record.blocker, /end-to-end/i);
});

test("UN-022 current-main candidate is implemented but not CI-tested or visually accepted", () => {
  const record = records.find((item) => item.id === "UN-022");
  assert.ok(record);
  assert.equal(record.status, "implemented (draft PR)");
  assert.ok(record.branchCommit.includes("PR #703"));
  assert.ok(record.branchCommit.includes("c6b1c638e18e0cbd79e67403852d48fdadd00e68"));
  assert.match(record.evidence, /dpl_tGFCnbJNAkE9VcwWeJEXKtEHY1YG/);
  assert.match(record.evidence, /READY/i);
  assert.match(record.blocker, /authenticated desktop \+ mid-range Android/i);
  assert.match(record.nextAction, /Android/i);
});

test("STU-032 records exact-head test/build evidence and READY preview", () => {
  const record = records.find((item) => item.id === "STU-032");
  assert.ok(record);
  assert.equal(record.status, "CI-tested");
  assert.ok(record.branchCommit.includes("PR #735"));
  assert.ok(record.branchCommit.includes("91c39a17c3ac7df030300e12ddfd91e702d9fbe3"));
  assert.match(record.evidence, /dpl_HFT5R8oUPj3CSU5gouz72eQQhH8G/);
  assert.match(record.evidence, /813 passed, 0 failed/i);
  assert.match(record.evidence, /READY/i);
  assert.match(record.blocker, /independent review and authenticated learner/i);
  assert.match(record.nextAction, /authenticated desktop and mobile/i);
});

test("UN-022 uses the current-main mobile-wash candidate and exact READY preview", () => {
  const record = records.find((item) => item.id === "UN-022");
  assert.ok(record);
  assert.equal(record.status, "implemented (draft PR)");
  assert.ok(record.branchCommit.includes("PR #703"));
  assert.ok(record.branchCommit.includes("c6b1c638e18e0cbd79e67403852d48fdadd00e68"));
  assert.match(record.evidence, /dpl_tGFCnbJNAkE9VcwWeJEXKtEHY1YG/);
  assert.match(record.evidence, /READY/i);
  assert.match(record.blocker, /authenticated desktop \+ mid-range Android/i);
});
test("Student Mode retains 60 protected records and no invented visual redesign", () => {
  const student = records.filter((record) => record.workstream === "Student Mode");
  assert.equal(student.length, 60);
  assert.equal(student.filter((record) => record.status === "proposed").length, 42);
  assert.equal(student.filter((record) => record.status === "implemented (draft PR)").length, 6);
  assert.equal(student.filter((record) => record.status === "CI-tested").length, 12);
  assert.match(ledger, /existing protected layouts, navigation, learning structure, prompts, routes, data boundaries and behaviour/i);
});

test("STU-037 and STU-038 record exact-head Vercel test/build and preview evidence without separate GitHub Actions runs", () => {
  const validation = records.find((item) => item.id === "STU-037");
  const aggregation = records.find((item) => item.id === "STU-038");
  assert.ok(validation && aggregation);
  assert.equal(validation.status, "CI-tested");
  assert.equal(aggregation.status, "CI-tested");
  assert.ok(validation.branchCommit.includes("PR #726"));
  assert.ok(validation.branchCommit.includes("8827e96576d93cca1b32b41d7c2037b157e2131f"));
  assert.ok(aggregation.branchCommit.includes("PR #727"));
  assert.ok(aggregation.branchCommit.includes("569f7b504234918b512daa032559bcdbdf465559"));
  assert.match(validation.evidence, /dpl_EE4kLcc3HxkdjW2nCkN2kex9hXfy/);
  assert.match(validation.evidence, /READY/i);
  assert.match(aggregation.evidence, /dpl_9S5t3aAFRHLMigzYw6RE44Pp6Suu/);
  assert.match(aggregation.evidence, /811 tests passed/i);
});

test("CI-036 records exact-head saved-video handoff checks and READY preview without production acceptance", () => {
  const record = records.find((item) => item.id === "CI-036");
  assert.ok(record);
  assert.equal(record.status, "CI-tested");
  assert.ok(record.branchCommit.includes("PR #573"));
  assert.ok(record.branchCommit.includes("3c45512087e8d5048c6a54b622841d02db48094d"));
  assert.match(record.evidence, /49975991848/);
  assert.match(record.evidence, /49975989783/);
  assert.match(record.evidence, /49975989766/);
  assert.match(record.evidence, /dpl_4mrfQ2D95sK3DyWTzGowcTTRYxoP/);
  assert.match(record.blocker, /predates current production main/i);
  assert.match(record.nextAction, /authenticated session/i);
});
