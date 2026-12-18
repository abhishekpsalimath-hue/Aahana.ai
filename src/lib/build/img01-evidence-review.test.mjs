import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_IMG01_EVIDENCE_REVIEW_V1.json", import.meta.url), "utf8"));

test("IMG-01 evidence review remains partial until perceptual and reference evidence exists", () => {
  assert.equal(review.review_id, "IMG-01");
  assert.equal(review.disposition, "partially_implemented_not_accepted");
  assert.match(review.reviewed_against_main, /^[a-f0-9]{40}$/);
  assert.ok(review.evidence.some((item) => item.source === "src/lib/creative/image-generation.mjs"));
  assert.ok(review.evidence.some((item) => item.source === "src/lib/creative/image-generation.test.mjs"));
  assert.ok(review.unresolved.some((item) => /blind-scored output corpus/.test(item)));
  assert.ok(review.unresolved.some((item) => /Reference-image preservation/.test(item)));
  assert.match(review.next_action, /Keep IMG-01 open/);
});

test("IMG-01 review does not promote prompt instructions into output-quality proof", () => {
  const instructionEvidence = review.evidence.find((item) => item.source === "src/lib/creative/creative-director.mjs");
  assert.match(instructionEvidence.verification, /not proof of generated-output fidelity/i);
});
