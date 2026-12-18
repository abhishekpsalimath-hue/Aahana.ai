import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const review = JSON.parse(readFileSync(new URL("../../../docs/AAHANA_500_LEGACY_REVIEW_BATCH_002.json", import.meta.url), "utf8"));
test("legacy review batch 002 preserves candidates 21 through 40", () => {
  assert.equal(review.reviewed_count, 20);
  assert.equal(review.records.length, 20);
  assert.deepEqual(review.records.map((item) => item.review_id), Array.from({ length: 20 }, (_, index) => "LEGACY-REVIEW-" + String(index + 21).padStart(3, "0")));
  assert.equal(new Set(review.records.map((item) => item.legacy_id)).size, 20);
});
test("legacy review batch 002 never promotes unverified work to accepted or complete", () => {
  for (const item of review.records) {
    assert.ok(review.allowed_statuses.includes(item.review_status), item.legacy_id);
    assert.ok(item.review_basis.length > 30, item.legacy_id);
    assert.ok(item.disposition.length > 30, item.legacy_id);
    assert.equal(item.canonical_task_acceptance, false);
    assert.equal(item.completion_claim, false);
    assert.ok(item.original_fields["Measurable acceptance criteria"]);
  }
});
