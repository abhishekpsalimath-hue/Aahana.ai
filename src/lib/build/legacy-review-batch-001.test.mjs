import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const review = JSON.parse(readFileSync(new URL("../../../docs/AAHANA_500_LEGACY_REVIEW_BATCH_001.json", import.meta.url), "utf8"));

test("legacy review batch preserves exactly 20 unique source candidates", () => {
  assert.equal(review.reviewed_count, 20);
  assert.equal(review.records.length, 20);
  assert.equal(new Set(review.records.map((item) => item.legacy_id)).size, 20);
  assert.equal(new Set(review.records.map((item) => item.review_id)).size, 20);
});

test("legacy reviews are evidence-based dispositions, never completion claims", () => {
  for (const item of review.records) {
    assert.ok(review.allowed_statuses.includes(item.review_status), item.legacy_id);
    assert.ok(item.review_basis.length > 30, item.legacy_id);
    assert.ok(item.disposition.length > 30, item.legacy_id);
    assert.equal(item.canonical_task_acceptance, false, item.legacy_id);
    assert.equal(item.completion_claim, false, item.legacy_id);
    assert.ok(item.original_fields["Measurable acceptance criteria"], item.legacy_id);
  }
});

test("every reviewed record retains its original source locator and current-main baseline", () => {
  for (const item of review.records) {
    assert.ok(item.source_file.startsWith("docs/"), item.legacy_id);
    assert.ok(Number.isInteger(item.source_line) && item.source_line > 0, item.legacy_id);
    assert.match(item.reviewed_against_main_sha, /^[a-f0-9]{40}$/);
  }
});
