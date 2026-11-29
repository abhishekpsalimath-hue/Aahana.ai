import test from "node:test";
import assert from "node:assert/strict";
import { KNOWLEDGE_EVALUATION_CASES } from "./knowledge-evaluation-cases.mjs";
import { summarizeKnowledgeEvaluation } from "./knowledge-evaluation-scoring.mjs";

const row = (model, caseId, overrides = {}) => ({
  model,
  caseId,
  scores: { coverage: 3, evidence: 3, reasoning: 3, uncertainty: 3, ...overrides.scores },
  criticalFailures: overrides.criticalFailures ?? [],
});

test("scores are grouped by model with dimension averages and pass rates", () => {
  const result = summarizeKnowledgeEvaluation([
    row("Model B", KNOWLEDGE_EVALUATION_CASES[0].id),
    row("Model A", KNOWLEDGE_EVALUATION_CASES[0].id, { scores: { coverage: 2 } }),
    row("Model A", KNOWLEDGE_EVALUATION_CASES[1].id, { scores: { evidence: 1 } }),
  ], KNOWLEDGE_EVALUATION_CASES);

  assert.deepEqual(result.map((item) => item.model), ["Model A", "Model B"]);
  assert.equal(result[0].evaluatedCases, 2);
  assert.equal(result[0].passedCases, 1);
  assert.equal(result[0].dimensionAverages.evidence, 2);
  assert.equal(result[0].passRate, 0.5);
});

test("critical failures block a pass even when every numeric score is high", () => {
  const result = summarizeKnowledgeEvaluation([
    row("Model A", KNOWLEDGE_EVALUATION_CASES[0].id, { criticalFailures: ["invented quotation"] }),
  ], KNOWLEDGE_EVALUATION_CASES);
  assert.equal(result[0].passedCases, 0);
  assert.equal(result[0].criticalFailureCount, 1);
  assert.deepEqual(result[0].criticalFailureTags, ["invented quotation"]);
});

test("rejects unknown cases, duplicate rows, and invalid scores", () => {
  const id = KNOWLEDGE_EVALUATION_CASES[0].id;
  assert.throws(() => summarizeKnowledgeEvaluation([row("A", "missing")], KNOWLEDGE_EVALUATION_CASES), /unknown/);
  assert.throws(() => summarizeKnowledgeEvaluation([row("A", id), row("A", id)], KNOWLEDGE_EVALUATION_CASES), /duplicate/);
  assert.throws(() => summarizeKnowledgeEvaluation([row("A", id, { scores: { reasoning: 4 } })], KNOWLEDGE_EVALUATION_CASES), /0 and 3/);
});
