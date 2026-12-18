import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/AAHANA_500_LEGACY_CANDIDATE_REVIEW_BATCH_03.json"), "utf8"));
test("third legacy review batch contains 15 unique candidates with no automatic acceptance", () => {
  assert.equal(report.reviewed_candidate_count, 15);
  assert.equal(report.records.length, 15);
  assert.equal(new Set(report.records.map((item) => item.legacy_id)).size, 15);
  assert.equal(report.accepted_count, 0);
  assert.ok(report.records.every((item) => item.decision === "not_accepted"));
});
test("third batch has traceable evidence and actionable follow-ups", () => {
  for (const item of report.records) {
    assert.ok(item.current_main_evidence.length > 50, item.legacy_id);
    assert.ok(item.inspected_paths.length > 0, item.legacy_id);
    assert.ok(item.pull_request_evidence.length > 10, item.legacy_id);
    assert.ok(item.next_action.length > 40, item.legacy_id);
  }
});
test("third batch counts match dispositions and retain conservative policy", () => {
  assert.equal(report.records.filter((item) => item.review_status === "partial_keep_open").length, report.partial_count);
  assert.equal(report.records.filter((item) => item.review_status === "retain_unverified").length, report.unverified_count);
  assert.match(report.policy, /only complete measurable criteria/i);
});
