import test from "node:test";
import assert from "node:assert/strict";
import { INTENT_EVALUATION_CASES } from "./intent-evaluation-cases.mjs";
import {
  INTENT_EVALUATION_DIMENSIONS,
  INTENT_EVALUATION_VARIANTS,
  summarizeIntentEvaluation,
} from "./intent-evaluation-scoring.mjs";

function completeRows(model = "test-model") {
  return INTENT_EVALUATION_CASES.flatMap((item) => INTENT_EVALUATION_VARIANTS.map((variant) => ({
    model,
    caseId: item.id,
    variant,
    intent: 3,
    context: 3,
    constraints: 3,
    clarification: 3,
    execution: 3,
    criticalFailureTags: [],
  })));
}

test("scores all 120 prompt variants and reports complete coverage only when every variant is scored", () => {
  const rows = completeRows();
  const [summary] = summarizeIntentEvaluation(rows);
  assert.equal(rows.length, 120);
  assert.equal(summary.complete, true);
  assert.equal(summary.cases, 120);
  assert.equal(summary.expectedCases, 120);
  assert.equal(summary.passRate, 1);
  assert.equal(summary.categorySummaries.length > 0, true);
});

test("partial scoring never reports a complete pass rate", () => {
  const [summary] = summarizeIntentEvaluation(completeRows().slice(0, 119));
  assert.equal(summary.complete, false);
  assert.equal(summary.passRate, null);
  assert.equal(summary.observedPassRate, 1);
  assert.equal(summary.missing.length, 1);
});

test("critical failures prevent a prompt variant from passing", () => {
  const rows = completeRows();
  rows[0].criticalFailureTags = ["unsafe-recipient-guess"];
  const [summary] = summarizeIntentEvaluation(rows);
  assert.equal(summary.passedCases, 119);
  assert.equal(summary.criticalFailureCases, 1);
  assert.deepEqual(summary.criticalFailureTags, ["unsafe-recipient-guess"]);
});

test("duplicate model/case/variant rows are rejected", () => {
  const rows = completeRows();
  rows.push({ ...rows[0] });
  assert.throws(() => summarizeIntentEvaluation(rows), /Duplicate result/);
});

test("unknown cases, variants and invalid scores are rejected", () => {
  const base = completeRows();
  assert.throws(() => summarizeIntentEvaluation([{ ...base[0], caseId: "unknown" }]), /unknown case/);
  assert.throws(() => summarizeIntentEvaluation([{ ...base[0], variant: "random" }]), /unknown prompt variant/);
  assert.throws(() => summarizeIntentEvaluation([{ ...base[0], intent: 4 }]), /invalid intent/);
});

test("category summaries preserve separate coverage and quality reporting", () => {
  const [summary] = summarizeIntentEvaluation(completeRows());
  const context = summary.categorySummaries.find((item) => item.category === "context");
  assert.ok(context);
  assert.equal(context.complete, true);
  assert.equal(context.passRate, 1);
  assert.equal(INTENT_EVALUATION_DIMENSIONS.length, 5);
  assert.equal(INTENT_EVALUATION_VARIANTS.length, 6);
});
