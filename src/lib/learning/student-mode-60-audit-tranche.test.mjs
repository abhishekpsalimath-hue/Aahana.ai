import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ledgerPath = resolve(process.cwd(), "docs/AAHANA_STUDENT_MODE_60_AUDIT_TASKS_V1.json");
const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));

 test("Student Mode tranche contains exactly 60 uniquely identified planned tasks", () => {
  assert.equal(ledger.workstream, "Student Mode");
  assert.equal(ledger.task_count, 60);
  assert.equal(ledger.records.length, 60);
  assert.equal(new Set(ledger.records.map((record) => record.task_id)).size, 60);
  assert.deepEqual(ledger.records.map((record) => record.task_id), Array.from({ length: 60 }, (_, index) => `STUDENT-500-${String(index + 1).padStart(3, "0")}`));
  assert.ok(ledger.records.every((record) => record.status === "planned" && record.task_type === "audit_or_test"));
});

test("Student Mode tasks have measurable acceptance and unique conflict scopes", () => {
  const conflictKeys = ledger.records.map((record) => record.conflict_key);
  const acceptance = ledger.records.map((record) => record.acceptance_criteria);
  assert.equal(new Set(conflictKeys).size, 60);
  assert.equal(new Set(acceptance).size, 60);
  assert.ok(ledger.records.every((record) => record.acceptance_criteria.length >= 40));
  assert.ok(ledger.records.every((record) => record.completion_evidence === null));
});

test("every Student Mode audit task points to an existing source file", () => {
  for (const record of ledger.records) {
    assert.ok(record.source_paths.length > 0, record.task_id);
    for (const sourcePath of record.source_paths) {
      assert.ok(existsSync(resolve(process.cwd(), sourcePath)), `${record.task_id}: missing ${sourcePath}`);
    }
  }
});

test("Student Mode tranche explicitly preserves the runtime protection boundary", () => {
  assert.match(ledger.protection_policy, /test\/audit-only/i);
  assert.ok(ledger.records.every((record) => /No runtime UI/.test(record.protected_scope)));
});
