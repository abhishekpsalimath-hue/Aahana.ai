import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_SIGNIN08_V1.json", import.meta.url), "utf8"));

test("SIGNIN-08 review is pinned to the refreshed mainline and one candidate", () => {
  assert.equal(review.reviewed_against_main, "89f7c4419ad531bb91e70c65b220a408fc8552d8");
  assert.deepEqual(review.reviews.map(item => item.legacy_id), ["SIGNIN-08"]);
  assert.equal(new Set(review.reviews.map(item => item.legacy_id)).size, 1);
});

test("account linking is not inferred from generic auth clients or callbacks", () => {
  const item = review.reviews[0];
  assert.equal(item.disposition, "no_account_linking_journey_found_dual_identity_proof_and_takeover_guards_unverified");
  assert.match(item.verified.join(" "), /no account-linking-specific route, adapter, policy or test module/);
  assert.match(item.unresolved.join(" "), /No flow demonstrates fresh proof of control of both/);
  assert.match(item.unresolved.join(" "), /No user-confirmed linking intent/);
  assert.notEqual(item.disposition, "complete");
});

test("acceptance requires explicit dual-identity proof and takeover negative tests", () => {
  const item = review.reviews[0];
  assert.match(review.policy, /proof of control of both identities/);
  assert.match(review.policy, /silent takeover or unintended merge/);
  assert.match(item.next, /recent proof of control of both identities/);
  assert.match(item.next, /replay and interruption/);
  assert.ok(item.sources.includes("src/app/auth/callback/route.js"));
});
