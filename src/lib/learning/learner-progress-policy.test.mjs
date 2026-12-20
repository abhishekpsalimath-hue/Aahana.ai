import test from "node:test";
import assert from "node:assert/strict";
import { validateLearningOutcomes } from "./learner-progress-policy.mjs";

const valid = (overrides = {}) => ({
  conceptId: "algebra.basics",
  correct: true,
  ...overrides,
});

test("STU-037 accepts compact valid outcomes and normalizes stable identifiers", () => {
  const result = validateLearningOutcomes([
    valid({ conceptId: "  ＡＬＧＥＢＲＡ.Basics  ", misconceptionId: " Sign.Error ", hintUsed: true, attempt: 2 }),
  ]);
  assert.ok(result);
  assert.deepEqual(result, [{
    conceptId: "algebra.basics",
    correct: true,
    misconceptionId: "sign.error",
    hintUsed: true,
    attempt: 2,
  }]);
});

test("STU-037 rejects non-arrays, empty arrays and more than 100 outcomes", () => {
  assert.equal(validateLearningOutcomes(null), null);
  assert.equal(validateLearningOutcomes({}), null);
  assert.equal(validateLearningOutcomes([]), null);
  assert.equal(validateLearningOutcomes(Array.from({ length: 101 }, (_, i) => valid({ conceptId: `concept-${i}` }))), null);
  assert.equal(validateLearningOutcomes(Array.from({ length: 100 }, (_, i) => valid({ conceptId: `concept-${i}` })).length === 100
    ? Array.from({ length: 100 }, (_, i) => valid({ conceptId: `concept-${i}` }))
    : [] ).length, 100);
});

test("STU-037 rejects malformed outcome objects and unsafe concept identifiers", () => {
  for (const value of [null, [], "outcome", 1]) assert.equal(validateLearningOutcomes([value]), null);
  for (const conceptId of ["", "  ", "../secret", "concept id", "x".repeat(81), 42]) {
    assert.equal(validateLearningOutcomes([valid({ conceptId })]), null, String(conceptId));
  }
});

test("STU-037 requires boolean correctness and validates optional hint and attempt fields", () => {
  for (const correct of [undefined, null, 0, 1, "true"]) {
    assert.equal(validateLearningOutcomes([valid({ correct })]), null);
  }
  for (const hintUsed of [null, 0, 1, "yes"]) {
    assert.equal(validateLearningOutcomes([valid({ hintUsed })]), null);
  }
  for (const attempt of [0, 11, 1.5, "2", null]) {
    assert.equal(validateLearningOutcomes([valid({ attempt })]), null);
  }
  assert.ok(validateLearningOutcomes([valid({ attempt: 1 })]));
  assert.ok(validateLearningOutcomes([valid({ attempt: 10 })]));
});

test("STU-037 treats an absent or empty misconception as no misconception and rejects malformed values", () => {
  assert.equal(validateLearningOutcomes([valid()])[0].misconceptionId, null);
  assert.equal(validateLearningOutcomes([valid({ misconceptionId: "" })])[0].misconceptionId, null);
  for (const misconceptionId of ["not a stable id", "x".repeat(81), 12]) {
    assert.equal(validateLearningOutcomes([valid({ misconceptionId })]), null);
  }
});

test("STU-037 emits only compact assessment signals and freezes validated records", () => {
  const result = validateLearningOutcomes([valid({
    learnerName: "private learner",
    freeText: "personal reflection",
    email: "learner@example.invalid",
  })]);
  assert.ok(result);
  assert.deepEqual(Object.keys(result[0]).sort(), ["attempt", "conceptId", "correct", "hintUsed", "misconceptionId"]);
  assert.equal("learnerName" in result[0], false);
  assert.equal("freeText" in result[0], false);
  assert.equal("email" in result[0], false);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result[0]), true);
});
