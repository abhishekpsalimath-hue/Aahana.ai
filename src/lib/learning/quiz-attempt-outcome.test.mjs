import test from "node:test";
import assert from "node:assert/strict";
import { createQuizAttemptOutcome } from "./quiz-attempt-outcome.mjs";

test("records the hint shown after the first incorrect answer", () => {
  assert.deepEqual(createQuizAttemptOutcome({
    questionIndex: 0, optionIndex: 1, correctIndex: 2, attempt: 1,
  }), {
    conceptId: "question-1",
    correct: false,
    misconceptionId: "question-1-choice-1",
    attempt: 1,
    hintUsed: true,
  });
});

test("does not mark a correct answer as hint-assisted", () => {
  const outcome = createQuizAttemptOutcome({
    questionIndex: 2, optionIndex: 3, correctIndex: 3, attempt: 1,
  });
  assert.equal(outcome.correct, true);
  assert.equal(outcome.misconceptionId, null);
  assert.equal(outcome.hintUsed, false);
});

test("records hint exposure on each incorrect retry and caps persisted attempt count", () => {
  const retry = createQuizAttemptOutcome({
    questionIndex: 0, optionIndex: 0, correctIndex: 2, attempt: 12,
  });
  assert.equal(retry.attempt, 10);
  assert.equal(retry.hintUsed, true);
});

test("rejects malformed question, option and attempt indices", () => {
  for (const input of [
    { questionIndex: -1, optionIndex: 0, correctIndex: 1, attempt: 1 },
    { questionIndex: 0, optionIndex: 4, correctIndex: 1, attempt: 1 },
    { questionIndex: 0, optionIndex: 0, correctIndex: -1, attempt: 1 },
    { questionIndex: 0, optionIndex: 0, correctIndex: 1, attempt: 0 },
  ]) assert.equal(createQuizAttemptOutcome(input), null);
});
