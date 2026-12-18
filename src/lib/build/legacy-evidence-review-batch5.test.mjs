import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH5_V1.json", import.meta.url), "utf8"));

test("batch five reviews Shield server identity candidates exactly once", () => {
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["SHIELD-01", "SHIELD-02"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 2);
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
});

test("domain-only Shield contracts are never promoted to deployed security enforcement", () => {
  for (const item of review.reviews) {
    assert.notEqual(item.disposition, "complete");
    assert.ok(item.verified.length > 0);
    assert.ok(item.unresolved.length > 0);
    assert.ok(item.sources.length > 0);
  }
});

test("SHIELD-01 retains server identity and durable persistence gates", () => {
  const item = review.reviews.find((entry) => entry.legacy_id === "SHIELD-01");
  assert.match(item.verified.join(" "), /pure domain contracts/);
  assert.match(item.unresolved.join(" "), /No trusted server-side actor or tenant identity/);
  assert.match(item.unresolved.join(" "), /No durable database event persistence/);
});

test("SHIELD-02 requires verified session identity and cross-tenant negative tests", () => {
  const item = review.reviews.find((entry) => entry.legacy_id === "SHIELD-02");
  assert.match(item.unresolved.join(" "), /No verified server-session adapter/);
  assert.match(item.unresolved.join(" "), /cross-tenant read-denial test/);
  assert.match(item.next, /forged tenant IDs/);
});
