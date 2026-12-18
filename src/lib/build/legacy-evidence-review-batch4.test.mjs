import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH4_V1.json", import.meta.url), "utf8"));

test("batch four contains five unique legacy candidate reviews", () => {
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["UNIV-01", "FLOW-01", "SHIELD-01", "BUILD-01", "ASSIST-02"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 5);
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
});

test("no review confuses policy contracts or draft PRs with production acceptance", () => {
  for (const item of review.reviews) {
    assert.notEqual(item.disposition, "complete");
    assert.ok(item.verified.length > 0);
    assert.ok(item.unresolved.length > 0);
    assert.ok(item.sources.length > 0);
    assert.ok(item.next.length > 20);
  }
});

test("Universe device acceptance remains a release gate", () => {
  const item = review.reviews.find((entry) => entry.legacy_id === "UNIV-01");
  assert.match(item.unresolved.join(" "), /mid-range Android/);
  assert.match(item.unresolved.join(" "), /frame pacing/);
});

test("Flow and Shield remain fail-closed pending trusted authorization", () => {
  const flow = review.reviews.find((entry) => entry.legacy_id === "FLOW-01");
  const shield = review.reviews.find((entry) => entry.legacy_id === "SHIELD-01");
  assert.match(flow.unresolved.join(" "), /Independent reviewer identity/);
  assert.match(shield.unresolved.join(" "), /Trusted server-side actor and tenant resolution/);
});

test("self-build proposal policy is not represented as a running worker", () => {
  const item = review.reviews.find((entry) => entry.legacy_id === "BUILD-01");
  assert.match(item.unresolved.join(" "), /performs no persistence/);
  assert.match(item.unresolved.join(" "), /no current-main durable worker route/);
});

test("login handoff remains pending exact-main and authenticated browser measurement", () => {
  const item = review.reviews.find((entry) => entry.legacy_id === "ASSIST-02");
  assert.match(item.unresolved.join(" "), /PR #463 remains open and draft/);
  assert.match(item.unresolved.join(" "), /cold\/warm desktop and mobile/);
});
