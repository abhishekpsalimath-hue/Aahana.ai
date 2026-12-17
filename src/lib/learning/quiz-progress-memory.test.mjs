import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_QUIZ_PREFIX,
  parseLearningQuizProgress,
  serializeLearningQuizProgress,
  validateLearningQuizProgress,
} from "./quiz-progress-memory.mjs";

const valid = {
  title: "Fractions", subject: "Mathematics", gradeBand: "middle",
  curriculum: "CBSE", language: "English",
  outcomes: [
    { conceptId: "fraction-equivalence", correct: true, hintUsed: false },
    { conceptId: "fraction-addition", correct: false, hintUsed: true, attempt: 2 },
  ],
};

test("validates quiz progress and derives summary from canonical outcomes", () => {
  const result = validateLearningQuizProgress(valid);
  assert.equal(result.questions, 2);
  assert.equal(result.correct, 1);
  assert.equal(result.attempts, 2);
  assert.equal(result.hintsUsed, 1);
});

test("rejects malformed outcome records and unsupported payload shapes", () => {
  assert.equal(validateLearningQuizProgress(null), null);
  assert.equal(validateLearningQuizProgress([]), null);
  assert.equal(validateLearningQuizProgress({ ...valid, outcomes: [{ conceptId: "x", correct: "yes" }] }), null);
  assert.equal(validateLearningQuizProgress({ ...valid, outcomes: Array(101).fill(valid.outcomes[0]) }), null);
});

test("round-trips valid persisted quiz progress without trusting stored summary fields", () => {
  const normalized = validateLearningQuizProgress(valid);
  const stored = { ...normalized, completedAt: "2026-12-17T04:00:00.000Z", correct: 999, hintsUsed: 999 };
  const parsed = parseLearningQuizProgress(serializeLearningQuizProgress(stored));
  assert.equal(parsed.correct, 1);
  assert.equal(parsed.hintsUsed, 1);
  assert.equal(parsed.completedAt, stored.completedAt);
});

test("rejects malformed prefixes, JSON, timestamps and invalid persisted outcomes", () => {
  assert.equal(parseLearningQuizProgress("other:{}"), null);
  assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + "{"), null);
  assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + JSON.stringify({ ...valid, completedAt: "not-a-date" })), null);
  assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + JSON.stringify({
    ...valid, completedAt: "2026-12-17T04:00:00.000Z",
    outcomes: [{ conceptId: "x", correct: 1 }],
  })), null);
});
