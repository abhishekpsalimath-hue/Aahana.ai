import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH4_V1.json", import.meta.url), "utf8"));

test("batch four contains the three intended unique legacy candidates", () => {
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["FLOW-02", "ASSIST-02", "UNIV-01"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 3);
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
});

test("no draft or device-pending candidate is promoted to complete", () => {
  for (const item of review.reviews) {
    assert.notEqual(item.disposition, "complete");
    assert.ok(item.verified.length > 0);
    assert.ok(item.unresolved.length > 0);
    assert.ok(item.sources.length > 0);
    assert.ok(item.next.length > 20);
  }
});

test("Flow approval remains explicitly fail-closed until independent review exists", () => {
  const flow = review.reviews.find((item) => item.legacy_id === "FLOW-02");
  assert.match(flow.verified.join(" "), /blocks owner self-approval/);
  assert.match(flow.unresolved.join(" "), /not in production/);
  assert.match(flow.unresolved.join(" "), /No authenticated two-account browser acceptance/);
});

test("assistant navigation CI is not confused with authenticated device acceptance", () => {
  const assist = review.reviews.find((item) => item.legacy_id === "ASSIST-02");
  assert.match(assist.verified.join(" "), /48723960617/);
  assert.match(assist.unresolved.join(" "), /not merged/);
  assert.match(assist.unresolved.join(" "), /cold- and warm-session navigation timings/);
});

test("merged Universe starfield work is not confused with visual device acceptance", () => {
  const universe = review.reviews.find((item) => item.legacy_id === "UNIV-01");
  assert.match(universe.verified.join(" "), /068347e5c06e639c9766178e2d56c59505f09e84/);
  assert.match(universe.unresolved.join(" "), /mid-range Android visual\/performance acceptance/);
  assert.match(universe.unresolved.join(" "), /context-loss recovery/);
});
