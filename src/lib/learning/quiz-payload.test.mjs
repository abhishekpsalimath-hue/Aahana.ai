import test from "node:test";
import assert from "node:assert/strict";
import { inspectQuizPayload } from "./quiz-payload.mjs";

const validQuiz = () => ({
  type: "aahana_quiz_v1",
  title: "Fractions challenge",
  questions: Array.from({ length: 10 }, (_, index) => ({
    question: "Which fraction matches example " + (index + 1) + "?",
    options: ["One half", "One third", "One quarter", "One fifth"],
    correctIndex: index % 4,
    explanation: "Compare the numerator and denominator carefully.",
    hint: "Look at the denominator first.",
    visual: "fraction",
  })),
});

test("STU-032 accepts only complete schema-valid quiz JSON", () => {
  const payload = JSON.stringify(validQuiz());
  const result = inspectQuizPayload(payload);
  assert.equal(result.kind, "valid");
  assert.equal(result.quiz.questions.length, 10);
});

test("STU-032 accepts fenced quiz JSON and JSON surrounded by explanatory prose", () => {
  const payload = JSON.stringify(validQuiz());
  assert.equal(inspectQuizPayload("```json\n" + payload + "\n```").kind, "valid");
  assert.equal(inspectQuizPayload("Here is your quiz:\n" + payload + "\nEnjoy!").kind, "valid");
});

test("STU-032 classifies truncated and malformed quiz JSON as invalid, never playable", () => {
  for (const payload of [
    '{"type":"aahana_quiz_v1","questions":[',
    'The quiz is ready: {"questions":[{"question":"unfinished"',
    '{"type":"aahana_quiz_v1","questions":[{"question":',
  ]) {
    const result = inspectQuizPayload(payload);
    assert.equal(result.kind, "invalid");
    assert.equal(result.quiz, null);
  }
});

test("STU-032 classifies parsed but schema-invalid quiz payloads as invalid", () => {
  const tooShort = validQuiz();
  tooShort.questions = tooShort.questions.slice(0, 9);
  const result = inspectQuizPayload(JSON.stringify(tooShort));
  assert.equal(result.kind, "invalid");
  assert.equal(result.quiz, null);
});

test("STU-032 leaves ordinary lesson prose as text", () => {
  assert.deepEqual(inspectQuizPayload("Let's explore fractions with a simple example."), {
    kind: "text",
    quiz: null,
  });
  assert.equal(inspectQuizPayload(null).kind, "text");
});

test("STU-032 finds a complete quiz when surrounding prose contains other braces", () => {
  const payload = JSON.stringify(validQuiz());
  const wrapped = "Example object {\"mode\":\"demo\"}. Quiz follows:\n" + payload + "\nTrailing note {not JSON}.";
  const result = inspectQuizPayload(wrapped);
  assert.equal(result.kind, "valid");
  assert.equal(result.quiz.questions.length, 10);
});

test("STU-032 respects escaped quotes and braces inside JSON strings", () => {
  const quiz = validQuiz();
  quiz.questions[0].question = "What does {x} mean when the text says " + JSON.stringify("hello") + "?";
  const result = inspectQuizPayload("Quiz:\n" + JSON.stringify(quiz) + "\nDone.");
  assert.equal(result.kind, "valid");
  assert.match(result.quiz.questions[0].question, /\{x\}/);
});

test("STU-032 recovers a complete quiz after an unmatched prose brace", () => {
  const payload = JSON.stringify(validQuiz());
  const wrapped = "A note starts an example {without closing it. The complete quiz follows:\\n" + payload;
  const result = inspectQuizPayload(wrapped);
  assert.equal(result.kind, "valid");
  assert.equal(result.quiz.questions.length, 10);
});

test("STU-032 prefers a later complete quiz over an earlier malformed quiz candidate", () => {
  const payload = JSON.stringify(validQuiz());
  const wrapped = 'Broken quiz: {"type":"aahana_quiz_v1","questions":[{"question":}]}\nValid quiz: ' + payload;
  const result = inspectQuizPayload(wrapped);
  assert.equal(result.kind, "valid");
  assert.equal(result.quiz.questions.length, 10);
});

test("STU-032 scans deeply nested and long prose without quadratic candidate rescans", () => {
  const payload = JSON.stringify(validQuiz());
  const wrapped = "context ".repeat(2000) + "{ unmatched context; quiz follows: " + payload;
  const result = inspectQuizPayload(wrapped);
  assert.equal(result.kind, "valid");
  assert.equal(result.quiz.questions.length, 10);
});

test("STU-032 does not treat a nested object with a quiz-like string as a complete quiz", () => {
  const payload = JSON.stringify(validQuiz());
  const wrapped = JSON.stringify({ note: "The key \\"questions\\": is mentioned here" }) + "\\n" + payload;
  const result = inspectQuizPayload(wrapped);
  assert.equal(result.kind, "valid");
  assert.equal(result.quiz.questions.length, 10);
});
