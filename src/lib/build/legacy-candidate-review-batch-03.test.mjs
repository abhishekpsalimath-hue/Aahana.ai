import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/AAHANA_500_LEGACY_CANDIDATE_REVIEW_BATCH_03.json"), "utf8"));

test("batch 03 preserves exactly 20 unique legacy source records", () => {
  assert.equal(report.reviewed_candidate_count, 20);
  assert.equal(report.records.length, 20);
  assert.equal(new Set(report.records.map((item) => item.legacy_id)).size, 20);
  assert.deepEqual(report.source_inventory_record_range, { first: 41, last: 60 });
  assert.ok(report.records.every((item) => item.source_file && Number.isInteger(item.source_line)));
});

test("batch 03 does not infer acceptance or completion from PR references", () => {
  assert.equal(report.accepted_count, 0);
  assert.equal(report.completed_count, 0);
  assert.ok(report.records.every((item) => item.decision === "not_accepted"));
  assert.match(report.policy, /never establish completion/i);
});

test("each candidate retains original fields, evidence, disposition and next action", () => {
  for (const item of report.records) {
    assert.ok(item.original_fields["Measurable acceptance criteria"], item.legacy_id);
    assert.ok(item.current_main_evidence.length > 40, item.legacy_id);
    assert.ok(item.pull_request_evidence.length > 10, item.legacy_id);
    assert.ok(item.next_action.length > 30, item.legacy_id);
    assert.ok(["partial_keep_open", "retain_unverified"].includes(item.review_status), item.legacy_id);
  }
});

test("batch dispositions reconcile exactly", () => {
  assert.equal(report.partial_count, 7);
  assert.equal(report.unverified_count, 13);
  assert.equal(report.partial_count + report.unverified_count, report.reviewed_candidate_count);
});
