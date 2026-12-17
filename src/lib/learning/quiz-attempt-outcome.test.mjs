import test from "node:test";
import assert from "node:assert/strict";
import { createQuizAttemptOutcome } from "./quiz-attempt-outcome.mjs";

test("records a hint on the first incorrect answer", () => {
  assert.deepEqual(createQuizAttemptOutcome({
    questionIndex: 0, optionIndex: 2, correctIndex: 1, attempt: 1,
  }), {
    conceptId: "question-1",
    correct: false,
    misconceptionId: "question-1-choice-2",
    attempt: 1,
    hintUsed: true,
  });
});

test("records a correct answer without a misconception or hint", () => {
  assert.deepEqual(createQuizAttemptOutcome({
    questionIndex: 3, optionIndex: 1, correctIndex: 1, attempt: 2,
  }), {
    conceptId: "question-4",
    correct: true,
    misconceptionId: null,
    attempt: 2,
    hintUsed: false,
  });
});

test("caps persisted attempt counts at the policy maximum", () => {
  const outcome = createQuizAttemptOutcome({
    questionIndex: 0, optionIndex: 0, correctIndex: 1, attempt: 99,
  });
  assert.equal(outcome.attempt, 10);
  assert.equal(outcome.hintUsed, true);
});

test("rejects malformed quiz response indexes and attempt counts", () => {
  for (const input of [
    { questionIndex: -1, optionIndex: 0, correctIndex: 0, attempt: 1 },
    { questionIndex: 0, optionIndex: 4, correctIndex: 0, attempt: 1 },
    { questionIndex: 0, optionIndex: 0, correctIndex: -1, attempt: 1 },
    { questionIndex: 0, optionIndex: 0, correctIndex: 0, attempt: 0 },
    { questionIndex: 0, optionIndex: 0, correctIndex: 0, attempt: 1.5 },
  ]) assert.equal(createQuizAttemptOutcome(input), null);
});

test("first incorrect answer contributes to the learner hint-exposure summary", async () => {
  const { summarizeLearningProgress } = await import("./learner-progress-policy.mjs");
  const outcome = createQuizAttemptOutcome({
    questionIndex: 1, optionIndex: 0, correctIndex: 2, attempt: 1,
  });
  const summary = summarizeLearningProgress([outcome]);
  assert.equal(summary.outcomeCount, 1);
  assert.equal(summary.concepts[0].hintsUsed, 1);
  assert.equal(summary.concepts[0].attempts, 1);
  assert.equal(summary.concepts[0].status, "developing");
});
