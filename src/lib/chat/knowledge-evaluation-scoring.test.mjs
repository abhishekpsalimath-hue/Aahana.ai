import test from "node:test";
import assert from "node:assert/strict";
import {
  summarizeKnowledgeEvaluation,
  KNOWLEDGE_EVALUATION_DIMENSIONS,
  KNOWLEDGE_SCORE_MAX,
  KNOWLEDGE_SCORE_MINIMUM,
} from "./knowledge-evaluation-scoring.mjs";

function row(overrides = {}) {
  return {
    caseId: "history-primary-evidence",
    model: "aahana-test",
    coverage: 3,
    evidence: 2,
    reasoning: 3,
    uncertainty: 2,
    criticalFailureTags: [],
    ...overrides,
  };
}

test("exposes a fixed, bounded rubric", () => {
  assert.deepEqual(KNOWLEDGE_EVALUATION_DIMENSIONS, ["coverage", "evidence", "reasoning", "uncertainty"]);
  assert.equal(KNOWLEDGE_SCORE_MAX, 3);
  assert.equal(KNOWLEDGE_SCORE_MINIMUM, 2);
});

test("passes a case only when every dimension clears the threshold and no critical failure exists", () => {
  const summary = summarizeKnowledgeEvaluation([
    row(),
    row({ caseId: "science-causation", coverage: 3, evidence: 3, reasoning: 3, uncertainty: 3, criticalFailureTags: ["unsupported-causation"] }),
    row({ caseId: "astronomy-evidence", uncertainty: 1 }),
  ])[0];
  assert.equal(summary.cases, 3);
  assert.equal(summary.passedCases, 1);
  assert.equal(summary.passRate, null, "partial results must not be reported as a final pass rate");
  assert.equal(summary.observedPassRate, 0.333);
  assert.equal(summary.complete, false);
  assert.ok(summary.missingCases.includes("sculpture-attribution"));
  assert.equal(summary.criticalFailureCases, 1);
  assert.deepEqual(summary.criticalFailureTags, ["unsupported-causation"]);
});

test("groups models deterministically and reports dimension averages", () => {
  const summary = summarizeKnowledgeEvaluation([
    row({ model: "z-model" }),
    row({ model: "a-model", caseId: "science-causation", evidence: 1 }),
  ]);
  assert.deepEqual(summary.map((item) => item.model), ["a-model", "z-model"]);
  assert.equal(summary[0].dimensionAverages.evidence, 1);
  assert.equal(summary[0].passedCases, 0);
  assert.equal(summary[0].passRate, null);
  assert.equal(summary[0].observedPassRate, 0);
});

test("reports per-domain coverage and withholds domain pass rates when a domain is incomplete", () => {
  const summary = summarizeKnowledgeEvaluation([row()])[0];
  const byDomain = new Map(summary.domainSummaries.map((item) => [item.domain, item]));
  const history = byDomain.get("history");
  const philosophy = byDomain.get("philosophy");
  assert.equal(history.cases, 1);
  assert.equal(history.expectedCases, 1);
  assert.equal(history.complete, true);
  assert.equal(history.passRate, 1);
  assert.equal(philosophy.cases, 0);
  assert.equal(philosophy.complete, false);
  assert.equal(philosophy.passRate, null);
  assert.equal(philosophy.observedPassRate, null);
  assert.deepEqual(philosophy.missingCases, ["philosophy-ethical-frameworks"]);
});

test("rejects empty input, unknown cases, invalid scores, and malformed failure tags", () => {
  assert.throws(() => summarizeKnowledgeEvaluation([]), /at least one/);
  assert.throws(() => summarizeKnowledgeEvaluation([row({ caseId: "not-a-case" })]), /unknown case/);
  assert.throws(() => summarizeKnowledgeEvaluation([row({ coverage: 4 })]), /coverage/);
  assert.throws(() => summarizeKnowledgeEvaluation([row({ evidence: 1.5 })]), /evidence/);
  assert.throws(() => summarizeKnowledgeEvaluation([row({ criticalFailureTags: ["x", "x"] })]), /unique/);
});

test("rejects duplicate model and case pairs", () => {
  assert.throws(() => summarizeKnowledgeEvaluation([row(), row()]), /Duplicate result/);
});

test("reports a final pass rate only when every evaluation case is scored", async () => {
  const { KNOWLEDGE_EVALUATION_CASES } = await import("./knowledge-evaluation-cases.mjs");
  const completeResults = KNOWLEDGE_EVALUATION_CASES.map((item) => row({ caseId: item.id }));
  const summary = summarizeKnowledgeEvaluation(completeResults)[0];
  assert.equal(summary.complete, true);
  assert.equal(summary.cases, KNOWLEDGE_EVALUATION_CASES.length);
  assert.equal(summary.expectedCases, KNOWLEDGE_EVALUATION_CASES.length);
  assert.deepEqual(summary.missingCases, []);
  assert.equal(summary.passRate, 1);
  assert.equal(summary.observedPassRate, 1);
  assert.equal(summary.domainSummaries.length, new Set(KNOWLEDGE_EVALUATION_CASES.map((item) => item.domain)).size);
  assert.ok(summary.domainSummaries.every((item) => item.complete && item.passRate === 1));
});
