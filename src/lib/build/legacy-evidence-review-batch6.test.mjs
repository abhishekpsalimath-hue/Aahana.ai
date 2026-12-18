import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH6_V1.json", import.meta.url), "utf8"));

test("batch six reviews only the intended sign-in reset candidate", () => {
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["SIGNIN-06"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 1);
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
});

test("reset-flow evidence is separated from provider-owned token guarantees", () => {
  const item = review.reviews[0];
  assert.equal(item.disposition, "safe_callback_and_session_guard_present_provider_token_lifecycle_unverified");
  assert.match(item.verified.join(" "), /exchangeCodeForSession/);
  assert.match(item.verified.join(" "), /resolveAuthCallbackPath/);
  assert.match(item.unresolved.join(" "), /replay\/expiry verifier/);
  assert.match(item.unresolved.join(" "), /single-use\/replay semantics/);
  assert.match(item.unresolved.join(" "), /client-side 60-second cooldown/);
  assert.ok(item.unresolved.length >= 4);
  assert.match(item.next, /expired, replayed, malformed/);
});

test("the candidate is never promoted to complete without provider and browser evidence", () => {
  const item = review.reviews[0];
  assert.notEqual(item.disposition, "complete");
  assert.ok(item.sources.includes("src/app/auth/callback/route.js"));
  assert.ok(item.sources.includes("src/lib/auth/auth-callback-path.test.mjs"));
  assert.ok(item.next.includes("verify provider expiry and single-use guarantees"));
});
