import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH2_V1.json", import.meta.url), "utf8"));

test("batch two contains five unique legacy candidate reviews", () => {
  assert.equal(review.reviews.length, 5);
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["VID-01", "AUTH-01", "FILE-02", "IMG-02", "CREATIVE-01"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 5);
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
});

test("no candidate is promoted to complete without full acceptance evidence", () => {
  for (const item of review.reviews) {
    assert.notEqual(item.disposition, "complete");
    assert.ok(item.verified.length > 0);
    assert.ok(item.unresolved.length > 0);
    assert.ok(item.sources.length > 0);
    assert.ok(item.next.length > 20);
  }
});

test("image integrity and evaluation specifications are not represented as perceptual proof", () => {
  const image = review.reviews.find((item) => item.legacy_id === "IMG-02");
  const creative = review.reviews.find((item) => item.legacy_id === "CREATIVE-01");
  assert.match(image.verified.join(" "), /perceptualQualityEvaluated=false/);
  assert.match(creative.unresolved.join(" "), /No real retained output score set/);
});
