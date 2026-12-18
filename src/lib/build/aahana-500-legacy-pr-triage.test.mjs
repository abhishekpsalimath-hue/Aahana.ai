import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file = new URL("../../../docs/AAHANA_500_LEGACY_PR_REFERENCE_TRIAGE_V1.json", import.meta.url);
const audit = JSON.parse(readFileSync(file, "utf8"));

test("legacy PR triage covers all 100 source candidates exactly once", () => {
  assert.equal(audit.record_count, 100);
  assert.equal(audit.records.length, 100);
  assert.equal(new Set(audit.records.map((record) => record.legacy_id)).size, 100);
});

test("legacy PR triage never treats PR state as task completion", () => {
  assert.ok(audit.records.every((record) => record.task_completion === "not_assessed"));
  assert.ok(audit.records.every((record) => record.required_next_review.includes("acceptance criteria")));
  assert.match(audit.warning, /not task acceptance or completion/i);
});

test("every referenced PR has an observed status and disposition", () => {
  const allowed = new Set(["open", "closed_merged", "closed_unmerged"]);
  for (const record of audit.records) {
    assert.ok(record.disposition);
    for (const pr of record.referenced_prs) assert.ok(allowed.has(pr.observed_status), record.legacy_id);
  }
});
