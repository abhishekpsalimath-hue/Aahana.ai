import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_QUIZ_PREFIX,
  parseLearningQuizProgress,
  serializeLearningQuizProgress,
  validateLearningQuizProgress,
} from "./quiz-progress-memory.mjs";

const validInput = {
  title: "Addition quiz",
  subject: "Mathematics",
  gradeBand: "primary",
  curriculum: "CBSE",
  language: "English",
  outcomes: [
    { conceptId: "addition.within_10", correct: true, hintUsed: false, attempt: 1 },
    { conceptId: "addition.within_10", correct: false, hintUsed: true, attempt: 2 },
    { conceptId: "subtraction.within_10", correct: true, hintUsed: false, attempt: 1 },
  ],
};

test("valid quiz progress round-trips with derived summary and canonical timestamp", () => {
  const validated = validateLearningQuizProgress(validInput);
  assert.ok(validated);
  assert.equal(validated.questions, 2);
  assert.equal(validated.correct, 2);
  assert.equal(validated.attempts, 3);
  assert.equal(validated.hintsUsed, 1);
  const parsed = parseLearningQuizProgress(serializeLearningQuizProgress(validated));
  assert.deepEqual(parsed, validated);
});

test("recomputes persisted summary counters from validated outcomes", () => {
  const normalized = validateLearningQuizProgress(validInput);
  const stored = {
    ...normalized,
    completedAt: "2026-12-17T04:00:00.000Z",
    questions: 999,
    correct: 999,
    attempts: 999,
    hintsUsed: 999,
  };
  const parsed = parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + JSON.stringify(stored));
  assert.equal(parsed.questions, 2);
  assert.equal(parsed.correct, 2);
  assert.equal(parsed.attempts, 3);
  assert.equal(parsed.hintsUsed, 1);
  assert.equal(parsed.completedAt, stored.completedAt);
});

test("rejects non-canonical, impossible, and missing completion timestamps", () => {
  const validated = validateLearningQuizProgress(validInput);
  for (const completedAt of [
    "yesterday",
    "2026-02-30T12:00:00.000Z",
    "2026-12-17",
    "2026-12-17T04:00:00+00:00",
    "",
    null,
  ]) {
    const payload = { ...validated, completedAt };
    assert.equal(
      parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + JSON.stringify(payload)),
      null,
      String(completedAt),
    );
  }
});

test("rejects malformed persisted outcome records", () => {
  const validated = validateLearningQuizProgress(validInput);
  const invalid = [
    { ...validated, outcomes: [] },
    { ...validated, outcomes: [{ conceptId: "bad id", correct: true }] },
    { ...validated, outcomes: [{ conceptId: "math", correct: "yes" }] },
    { ...validated, outcomes: [{ conceptId: "math", correct: true, hintUsed: "yes" }] },
    { ...validated, outcomes: [{ conceptId: "math", correct: true, attempt: 11 }] },
    { ...validated, outcomes: Array(101).fill(validInput.outcomes[0]) },
    { ...validated, outcomes: Array.from({ length: 11 }, (_, i) => ({ conceptId: "concept-" + i, correct: true })) },
  ];
  for (const payload of invalid) {
    assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + JSON.stringify(payload)), null);
  }
});

test("rejects malformed envelopes and unrelated storage keys", () => {
  assert.equal(parseLearningQuizProgress(null), null);
  assert.equal(parseLearningQuizProgress("other:" + JSON.stringify(validInput)), null);
  assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + "{"), null);
  assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + "[]"), null);
  assert.equal(parseLearningQuizProgress(LEARNING_QUIZ_PREFIX + JSON.stringify({
    ...validInput,
    completedAt: "2026-12-17T04:00:00.000Z",
    outcomes: [null],
  })), null);
});
