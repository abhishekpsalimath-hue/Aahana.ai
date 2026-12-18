import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/AAHANA_500_LEGACY_CANDIDATE_REVIEW_BATCH_02.json"), "utf8"));
test("second legacy review batch has 15 unique, explicitly unaccepted candidates", () => {
  assert.equal(report.reviewed_candidate_count, 15);
  assert.equal(report.records.length, 15);
  assert.equal(new Set(report.records.map((item) => item.legacy_id)).size, 15);
  assert.equal(report.accepted_count, 0);
  assert.ok(report.records.every((item) => item.decision === "not_accepted"));
});
test("each second-batch decision contains evidence and a next action", () => {
  for (const item of report.records) {
    assert.ok(item.current_main_evidence.length > 60, item.legacy_id);
    assert.ok(item.inspected_paths.length > 0, item.legacy_id);
    assert.ok(item.pull_request_evidence.length > 10, item.legacy_id);
    assert.ok(item.next_action.length > 40, item.legacy_id);
  }
});
test("second-batch dispositions reconcile to partial and unverified counts", () => {
  assert.equal(report.records.filter((item) => item.review_status === "partial_keep_open").length, report.partial_count);
  assert.equal(report.records.filter((item) => item.review_status === "retain_unverified").length, report.unverified_count);
  assert.match(report.policy, /full measurable criterion/i);
});
