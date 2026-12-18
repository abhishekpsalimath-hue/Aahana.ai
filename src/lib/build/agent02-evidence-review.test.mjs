import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../docs/AAHANA_500_AGENT02_EVIDENCE_REVIEW_V1.json", import.meta.url), "utf8"));

test("AGENT-02 evidence distinguishes planner controls from worker lifecycle acceptance", () => {
  assert.equal(review.review_id, "AGENT-02");
  assert.equal(review.disposition, "planner_controls_present_broader_acceptance_pending");
  assert.ok(review.evidence.some((item) => item.source === "src/lib/build/daily-autonomous-backlog.test.mjs"));
  assert.ok(review.evidence.some((item) => item.source === "src/lib/build/workstream-registry.test.mjs"));
  assert.ok(review.unresolved.some((item) => /exact current main SHA/.test(item)));
  assert.ok(review.unresolved.some((item) => /conflict-lock\/lease lifecycle/.test(item)));
  assert.match(review.next_action, /do not mark the full AGENT-02 candidate complete/);
});

test("AGENT-02 review does not treat planned proposals as executed worker tasks", () => {
  assert.match(review.safety, /No worker activation/);
  assert.match(review.unresolved.join(" "), /Worker activation, durable execution, atomic claims, recovery/);
});
