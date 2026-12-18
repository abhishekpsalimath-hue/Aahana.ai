import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH3_V1.json", import.meta.url), "utf8"));

test("batch three contains five unique legacy candidate reviews", () => {
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["CORE-01", "FILE-01", "VID-03", "LANG-01", "LANG-02"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 5);
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
});

test("no candidate is promoted to complete without end-to-end acceptance evidence", () => {
  for (const item of review.reviews) {
    assert.notEqual(item.disposition, "complete");
    assert.ok(item.verified.length > 0);
    assert.ok(item.unresolved.length > 0);
    assert.ok(item.sources.length > 0);
    assert.ok(item.next.length > 20);
  }
});

test("planned video continuity is not represented as rendered-output proof", () => {
  const video = review.reviews.find((item) => item.legacy_id === "VID-03");
  assert.match(video.unresolved.join(" "), /does not inspect rendered video/);
  assert.match(video.unresolved.join(" "), /no retained generated multi-shot samples/);
});

test("unmerged speech work is not represented as integrated or device-verified", () => {
  const language = review.reviews.find((item) => item.legacy_id === "LANG-01");
  const playback = review.reviews.find((item) => item.legacy_id === "LANG-02");
  assert.match(language.unresolved.join(" "), /open draft PR #437/);
  assert.match(playback.unresolved.join(" "), /not imported by the current assistant workspace/);
  assert.match(playback.unresolved.join(" "), /Physical-device/);
});

test("bounded PDF extraction is distinguished from fixture and browser acceptance", () => {
  const file = review.reviews.find((item) => item.legacy_id === "FILE-01");
  assert.match(file.verified.join(" "), /14,000-character/);
  assert.match(file.unresolved.join(" "), /real malformed, encrypted or partial PDF fixture corpus/);
});
