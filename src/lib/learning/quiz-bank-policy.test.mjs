import test from "node:test";
import assert from "node:assert/strict";
import {
  createQuizPackFingerprint,
  createQuizPackKey,
  removeDuplicateQuizPacks,
  supportedQuizVisuals,
  validateQuizPack,
} from "./quiz-bank-policy.mjs";

function question(index, overrides = {}) {
  return {
    question: `Explain the concept of number ${index}?`,
    options: ["First choice", "Second choice", "Third choice", "Fourth choice"],
    correctIndex: 0,
    explanation: "This is the explanation for the concept.",
    hint: "Think about the first clue.",
    visual: "fraction",
    ...overrides,
  };
}

function pack(count = 10, overrides = {}) {
  return {
    type: "aahana_quiz_v1",
    title: "Number challenge",
    questions: Array.from({ length: count }, (_, index) => question(index, overrides)),
  };
}

test("accepts the exact 10 and 20 question boundaries and rejects 9 and 21", () => {
  assert.equal(validateQuizPack(pack(9)), null);
  assert.equal(validateQuizPack(pack(10))?.questions.length, 10);
  assert.equal(validateQuizPack(pack(20))?.questions.length, 20);
  assert.equal(validateQuizPack(pack(21)), null);
});

test("rejects malformed envelopes, arrays and missing question arrays", () => {
  assert.equal(validateQuizPack(null), null);
  assert.equal(validateQuizPack([]), null);
  assert.equal(validateQuizPack({ type: "wrong", questions: pack().questions }), null);
  assert.equal(validateQuizPack({ type: "aahana_quiz_v1", questions: {} }), null);
});

test("normalizes title, question, explanation and hint without changing correct answer", () => {
  const value = pack(10);
  value.questions[0] = {
    ...value.questions[0],
    question: "  Explain   the concept of number 0? ",
    explanation: "  A number   explanation. ",
    hint: "  Think   carefully. ",
  };
  const result = validateQuizPack(value);
  assert.ok(result);
  assert.equal(result.title, "Number challenge");
  assert.equal(result.questions[0].question, "Explain the concept of number 0?");
  assert.equal(result.questions[0].explanation, "A number explanation.");
  assert.equal(result.questions[0].hint, "Think carefully.");
  assert.equal(result.questions[0].correctIndex, 0);
});

test("rejects duplicate question stems after Unicode and punctuation normalization", () => {
  const value = pack(10);
  value.questions[1].question = "EXPLAIN the concept of number 0!!!";
  assert.equal(validateQuizPack(value), null);
});

test("rejects duplicate options after NFKC, case and whitespace normalization", () => {
  const value = pack(10);
  value.questions[0].options = ["Option A", " option   a ", "Option C", "Option D"];
  assert.equal(validateQuizPack(value), null);
});

test("rejects wrong option count, empty options and invalid correct-answer indices", () => {
  for (const invalid of [
    { options: ["A", "B", "C"], correctIndex: 0 },
    { options: ["A", "B", "C", ""], correctIndex: 0 },
    { options: ["A", "B", "C", "D"], correctIndex: -1 },
    { options: ["A", "B", "C", "D"], correctIndex: 4 },
    { options: ["A", "B", "C", "D"], correctIndex: 1.5 },
  ]) {
    const value = pack(10);
    value.questions[0] = question(0, invalid);
    assert.equal(validateQuizPack(value), null);
  }
});

test("rejects overlong fields and unsupported visual identifiers", () => {
  const longQuestion = pack(10);
  longQuestion.questions[0].question = "q".repeat(501);
  assert.equal(validateQuizPack(longQuestion), null);

  const longHint = pack(10);
  longHint.questions[0].hint = "h".repeat(301);
  assert.equal(validateQuizPack(longHint), null);

  const invalidVisual = pack(10);
  invalidVisual.questions[0].visual = "unknown-visual";
  assert.equal(validateQuizPack(invalidVisual), null);
  assert.ok(supportedQuizVisuals.includes("fraction"));
});

test("quiz pack key is stable across case and whitespace normalization", () => {
  assert.equal(
    createQuizPackKey({ subject: "Math", topic: "Fractions", gradeBand: "primary" }),
    createQuizPackKey({ subject: " math ", topic: "  fractions ", gradeBand: "PRIMARY" }),
  );
});

test("fingerprint changes when the correct answer changes, but not when option order changes", () => {
  const original = pack(10).questions;
  const changedAnswer = original.map((item, index) => index === 0 ? { ...item, correctIndex: 1 } : item);
  const reordered = original.map((item, index) => index === 0
    ? { ...item, options: ["Second choice", "First choice", "Third choice", "Fourth choice"], correctIndex: 1 }
    : item);

  assert.notEqual(createQuizPackFingerprint(original), createQuizPackFingerprint(changedAnswer));
  assert.equal(createQuizPackFingerprint(original), createQuizPackFingerprint(reordered));
});

test("fingerprint rejects invalid option sets or missing correct answers", () => {
  const invalid = pack(10).questions;
  invalid[0] = { ...invalid[0], correctIndex: 8 };
  assert.equal(createQuizPackFingerprint(invalid), null);
});

test("duplicate pack removal preserves first-seen order and removes repeats", () => {
  const first = pack(10);
  const second = pack(10);
  second.title = "Another title";
  second.questions[0] = { ...second.questions[0], correctIndex: 1 };
  const result = removeDuplicateQuizPacks([first, second, first]);
  assert.equal(result.length, 2);
  assert.equal(result[0].fingerprint, createQuizPackFingerprint(first.questions));
  assert.equal(result[1].fingerprint, createQuizPackFingerprint(second.questions));
  assert.deepEqual(removeDuplicateQuizPacks([first], [result[0].fingerprint]), []);
});
