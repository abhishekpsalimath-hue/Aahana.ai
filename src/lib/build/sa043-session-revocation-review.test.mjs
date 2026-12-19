import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_SIGNIN_SA043_SESSION_REVOCATION_REVIEW_V1.json", import.meta.url), "utf8"));

test("SA-043 review is tied to the inspected mainline and canonical assignment", () => {
  assert.equal(review.task_id, "SA-043");
  assert.equal(review.workstream, "Sign-in and account journeys");
  assert.equal(review.reviewed_against_main, "89f7c4419ad531bb91e70c65b220a408fc8552d8");
  assert.equal(review.status, "partial_evidence_review");
});

test("session revocation does not claim that access JWTs instantly expire", () => {
  const evidence = review.verified.join(" ");
  assert.match(evidence, /defaults to global/);
  assert.match(evidence, /Access JWTs remain valid until expiry/);
  assert.match(review.unresolved.join(" "), /unexpired access JWT/);
});

test("acceptance requires explicit scope and multi-session negative tests", () => {
  assert.ok(review.acceptance.some(item => /scope/.test(item)));
  assert.ok(review.acceptance.some(item => /at least two sessions/.test(item)));
  assert.ok(review.acceptance.some(item => /sensitive operations/.test(item)));
  assert.equal(review.browser_device, "not_verified");
  assert.equal(review.production, "unchanged");
});
