import test from "node:test";
import assert from "node:assert/strict";
import { INTENT_EVALUATION_DIMENSIONS, INTENT_EVALUATION_SCORE_MINIMUM } from "./intent-evaluation-scoring.mjs";
import { INTENT_EVALUATION_RUBRIC, validateIntentEvaluationRubric } from "./intent-evaluation-rubric.mjs";

test("rubric defines a clear 0-3 anchor for every evaluation dimension", () => {
  assert.deepEqual(Object.keys(INTENT_EVALUATION_RUBRIC.dimensions).sort(), [...INTENT_EVALUATION_DIMENSIONS].sort());
  assert.deepEqual(Object.keys(INTENT_EVALUATION_RUBRIC.scoreScale), ["0", "1", "2", "3"]);
  for (const description of Object.values(INTENT_EVALUATION_RUBRIC.dimensions)) assert.ok(description.length > 20);
  for (const description of Object.values(INTENT_EVALUATION_RUBRIC.scoreScale)) assert.ok(description.length > 20);
});

test("rubric pass threshold matches the scorer and critical failures override numeric scores", () => {
  assert.equal(INTENT_EVALUATION_RUBRIC.minimumPassingScore, INTENT_EVALUATION_SCORE_MINIMUM);
  assert.match(INTENT_EVALUATION_RUBRIC.criticalFailurePolicy, /makes that prompt variant fail/i);
  assert.equal(validateIntentEvaluationRubric(), true);
});
