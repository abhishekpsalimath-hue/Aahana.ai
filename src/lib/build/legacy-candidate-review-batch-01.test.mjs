import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/AAHANA_500_LEGACY_CANDIDATE_REVIEW_BATCH_01.json"), "utf8"));

test("legacy adjudication batch reviews exactly 15 unique candidates without auto-acceptance", () => {
  assert.equal(report.reviewed_candidate_count, 15);
  assert.equal(report.records.length, 15);
  assert.equal(new Set(report.records.map((record) => record.legacy_id)).size, 15);
  assert.equal(report.accepted_count, 0);
  assert.ok(report.records.every((record) => record.decision === "not_accepted"));
});

test("each legacy adjudication records evidence, PR state and a concrete next action", () => {
  for (const record of report.records) {
    assert.ok(record.current_main_evidence.length > 50, record.legacy_id);
    assert.ok(record.inspected_paths.length > 0, record.legacy_id);
    assert.ok(record.pull_request_evidence.length > 10, record.legacy_id);
    assert.ok(record.next_action.length > 40, record.legacy_id);
    assert.ok(["partial_keep_open", "retain_unverified"].includes(record.review_status));
  }
});

test("adjudication policy does not equate PR presence or CI success with acceptance", () => {
  assert.match(report.policy, /not accepted merely because a PR exists/i);
  assert.equal(report.records.filter((record) => record.review_status === "partial_keep_open").length, report.partial_count);
  assert.equal(report.records.filter((record) => record.review_status === "retain_unverified").length, report.unverified_count);
});
