import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_QUIZ_PREFIX,
  parseLearningQuizProgress,
  serializeLearningQuizProgress,
  validateLearningQuizProgress,
} from "./quiz-progress-memory.mjs";

const validInput = {
  title: "Fractions",
  subject: "Mathematics",
  gradeBand: "primary",
  curriculum: "Not specified",
  language: "Use my language",
  outcomes: [
    { conceptId: "question-1", correct: true, misconceptionId: null, hintUsed: false, attempt: 1 },
    { conceptId: "question-2", correct: false, misconceptionId: "question-2-choice-b", hintUsed: true, attempt: 2 },
  ],
};

test("validates and summarizes compact quiz outcomes without learner free-text", () => {
  const progress = validateLearningQuizProgress(validInput);
  assert.equal(progress.questions, 2);
  assert.equal(progress.correct, 1);
  assert.equal(progress.attempts, 2);
  assert.equal(progress.hintsUsed, 1);
  assert.equal(progress.subject, "Mathematics");
  assert.ok(Number.isFinite(Date.parse(progress.completedAt)));
});

test("rejects invalid or excessive quiz progress payloads", () => {
  assert.equal(validateLearningQuizProgress(null), null);
  assert.equal(validateLearningQuizProgress({ ...validInput, outcomes: [] }), null);
  assert.equal(validateLearningQuizProgress({ ...validInput, outcomes: Array.from({ length: 101 }, (_, i) => ({ conceptId: "q" + i, correct: true })) }), null);
  assert.equal(validateLearningQuizProgress({ ...validInput, subject: "" }), null);
});

test("round-trips valid saved quiz progress", () => {
  const progress = validateLearningQuizProgress(validInput);
  const parsed = parseLearningQuizProgress(serializeLearningQuizProgress(progress));
  assert.equal(parsed.title, progress.title);
  assert.equal(parsed.questions, progress.questions);
  assert.equal(parsed.completedAt, progress.completedAt);
});

test("rejects malformed, non-canonical, or impossible saved timestamps", () => {
  const progress = validateLearningQuizProgress(validInput);
  for (const completedAt of ["not-a-date", "2026-02-30T12:00:00.000Z", "2026-12-01T12:00:00Z", "x".repeat(31)]) {
    const content = LEARNING_QUIZ_PREFIX + JSON.stringify({ ...progress, completedAt });
    assert.equal(parseLearningQuizProgress(content), null);
  }
});

test("rejects records outside the learning quiz namespace", () => {
  assert.equal(parseLearningQuizProgress("other:" + JSON.stringify(validInput)), null);
});
