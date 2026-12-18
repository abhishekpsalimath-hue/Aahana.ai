import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_LEGACY_EVIDENCE_REVIEW_BATCH7_V1.json", import.meta.url), "utf8"));

test("batch seven reviews only SIGNIN-07 against the recorded mainline", () => {
  assert.deepEqual(review.reviews.map((item) => item.legacy_id), ["SIGNIN-07"]);
  assert.equal(new Set(review.reviews.map((item) => item.legacy_id)).size, 1);
  assert.equal(review.reviewed_against_main, "131882918961a540619d85d4ba5f5bf9f13c6062");
});

test("absence of an application MFA journey is not misrepresented as provider disablement", () => {
  const item = review.reviews[0];
  assert.equal(item.disposition, "no_application_mfa_journey_found_provider_capability_and_explicit_rejection_unverified");
  assert.match(item.verified.join(" "), /no MFA enrollment, challenge/);
  assert.match(item.unresolved.join(" "), /No authenticated Supabase project configuration/);
  assert.match(item.unresolved.join(" "), /explicit application UI\/API rejection/);
  assert.match(item.unresolved.join(" "), /absence of an app flow is not evidence/);
  assert.notEqual(item.disposition, "complete");
});

test("MFA acceptance retains enrollment, challenge, recovery and assurance gates", () => {
  const item = review.reviews[0];
  assert.match(item.next, /enrollment, challenge, recovery and step-up assurance/);
  assert.ok(item.sources.includes("src/app/login/page.jsx"));
  assert.ok(item.sources.includes("src/lib/supabase/server.js"));
});
