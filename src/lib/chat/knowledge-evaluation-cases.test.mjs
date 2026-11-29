import test from "node:test";
import assert from "node:assert/strict";
import { KNOWLEDGE_EVALUATION_CASES, KNOWLEDGE_EVALUATION_CRITERIA } from "./knowledge-evaluation-cases.mjs";

test("knowledge evaluation cases have unique stable IDs and cover distinct domains", () => {
  const ids = KNOWLEDGE_EVALUATION_CASES.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(KNOWLEDGE_EVALUATION_CASES.length >= 20);
  const domains = new Set(KNOWLEDGE_EVALUATION_CASES.map((item) => item.domain));
  assert.ok(domains.size >= 18);
  for (const domain of ["philosophy", "linguistics", "engineering", "ecology", "economics", "geography", "music", "public-health", "art-history", "computer-science", "biology", "chemistry", "physics", "geology", "agriculture"]) {
    assert.ok(domains.has(domain), `missing evaluation domain: ${domain}`);
  }
});

test("every case has a concrete prompt and observable answer criteria", () => {
  for (const item of KNOWLEDGE_EVALUATION_CASES) {
    assert.ok(item.prompt.trim().length >= 20, item.id);
    assert.ok(item.mustCover.length >= KNOWLEDGE_EVALUATION_CRITERIA.minimumMustCoverPerCase, item.id);
    assert.ok(item.criticalFailures.length >= KNOWLEDGE_EVALUATION_CRITERIA.minimumCriticalFailuresPerCase, item.id);
    assert.ok(item.mustCover.every((criterion) => criterion.trim()), item.id);
    assert.ok(item.criticalFailures.every((failure) => failure.trim()), item.id);
  }
});

test("evaluation set explicitly includes evidence, uncertainty, and causal reasoning risks", () => {
  const allText = KNOWLEDGE_EVALUATION_CASES.flatMap((item) => [...item.mustCover, ...item.criticalFailures]).join(" ").toLowerCase();
  assert.match(allText, /evidence|corroboration|observational/);
  assert.match(allText, /uncertainty|limits of inference/);
  assert.match(allText, /causation/);
  assert.match(allText, /fabricat|inventing/);
});
