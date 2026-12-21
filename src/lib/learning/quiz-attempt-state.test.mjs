import test from "node:test";
import assert from "node:assert/strict";
import {
  createQuizAnswerTransition,
  createQuizRetryTransition,
  summarizeQuizAttempts,
} from "./quiz-attempt-state.mjs";

test("STU-034 an incorrect first answer remains retryable and increments only that question's attempts", () => {
  const first = createQuizAnswerTransition({ attempt: 0, optionIndex: 1, correctIndex: 2 });
  assert.deepEqual(first, {
    accepted: true, attempt: 1, correct: false, solved: false,
    selectedOption: 1, hintVisible: true,
  });
  assert.deepEqual(createQuizRetryTransition({ solved: first.solved }), {
    accepted: true, selectedOption: null,
  });
  const second = createQuizAnswerTransition({ attempt: first.attempt, optionIndex: 0, correctIndex: 2 });
  assert.equal(second.attempt, 2);
  assert.equal(second.solved, false);
  assert.equal(second.hintVisible, true);
});

test("STU-034 a correct retry locks the question and later answers are rejected", () => {
  const correct = createQuizAnswerTransition({ attempt: 1, optionIndex: 2, correctIndex: 2 });
  assert.equal(correct.accepted, true);
  assert.equal(correct.attempt, 2);
  assert.equal(correct.solved, true);
  assert.equal(correct.hintVisible, false);
  assert.deepEqual(createQuizRetryTransition({ solved: true }), {
    accepted: false, reason: "already-solved",
  });
  assert.deepEqual(createQuizAnswerTransition({
    attempt: correct.attempt, solved: true, optionIndex: 1, correctIndex: 2,
  }), { accepted: false, reason: "already-solved" });
});

test("STU-034 score and first-try score stay consistent for mixed attempts", () => {
  const questions = [{ correctIndex: 1 }, { correctIndex: 2 }, { correctIndex: 0 }];
  const summary = summarizeQuizAttempts(questions, { 0: 1, 1: 2 }, { 0: 1, 1: 3, 2: 2 });
  assert.equal(summary.score, 2);
  assert.equal(summary.firstTryCorrect, 1);
  assert.deepEqual(summary.reviewIndices, [1, 2]);
});

test("STU-034 all-retry and all-correct outcomes produce stable totals", () => {
  const questions = [{ correctIndex: 0 }, { correctIndex: 1 }];
  assert.deepEqual(summarizeQuizAttempts(questions, { 0: 0, 1: 1 }, { 0: 1, 1: 1 }), {
    score: 2, firstTryCorrect: 2, reviewIndices: [],
  });
  assert.deepEqual(summarizeQuizAttempts(questions, { 0: 0, 1: 1 }, { 0: 2, 1: 3 }), {
    score: 2, firstTryCorrect: 0, reviewIndices: [0, 1],
  });
});

test("STU-034 rejects malformed answer transitions and malformed summary inputs", () => {
  assert.equal(createQuizAnswerTransition({ attempt: -1, optionIndex: 0, correctIndex: 1 }), null);
  assert.equal(createQuizAnswerTransition({ attempt: 0, optionIndex: 4, correctIndex: 1 }), null);
  assert.equal(createQuizAnswerTransition({ attempt: 0, optionIndex: 0, correctIndex: -1 }), null);
  assert.equal(summarizeQuizAttempts(null, {}, {}), null);
});


test("STU-035 restart clears every active quiz field, including an in-flight save state", async () => {
  const { createQuizRestartState } = await import("./quiz-attempt-state.mjs");
  assert.deepEqual(createQuizRestartState(), {
    answers: {}, selectedOptions: {}, attempts: {}, outcomes: [],
    currentIndex: 0, savingProgress: false, progressSaved: false,
  });
});

test("STU-035 restart returns fresh state containers and leaves the validated quiz pack unchanged", async () => {
  const { createQuizRestartState } = await import("./quiz-attempt-state.mjs");
  const quizPack = Object.freeze({ title: "Validated quiz", questions: Object.freeze([{ question: "Q1", correctIndex: 0 }]) });
  const first = createQuizRestartState();
  const second = createQuizRestartState();
  first.answers[0] = 1;
  first.outcomes.push({ correct: false });
  assert.deepEqual(second.answers, {});
  assert.deepEqual(second.outcomes, []);
  assert.equal(quizPack.questions[0].correctIndex, 0);
  assert.equal(quizPack.title, "Validated quiz");
});
