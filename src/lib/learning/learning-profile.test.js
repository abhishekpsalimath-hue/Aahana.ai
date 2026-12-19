import test from "node:test";
import assert from "node:assert/strict";
import { validateLearningProfile } from "./learning-profile.js";

test("derives category from the canonical subject catalogue", () => {
  const result = validateLearningProfile({ category: "Invented", subject: "Algebra", gradeBand: "secondary", curriculum: "CBSE", language: "English", learningMode: "visual" });
  assert.equal(result.category, "Mathematics");
  assert.equal(result.subject, "Algebra");
  assert.equal(result.learningMode, "visual");
});

test("rejects unknown subjects and malformed profiles", () => {
  assert.equal(validateLearningProfile({ subject: "Made-up subject" }), null);
  assert.equal(validateLearningProfile(null), null);
  assert.equal(validateLearningProfile([]), null);
});

test("normalizes unsupported options without trusting client category", () => {
  const result = validateLearningProfile({ category: "Engineering", subject: "Physics", gradeBand: "fake", schoolGrade: "<script>", curriculum: "fake", language: "x".repeat(36), learningMode: "fake" });
  assert.equal(result.category, "Natural sciences");
  assert.equal(result.gradeBand, "not-sure");
  assert.equal(result.schoolGrade, "");
  assert.equal(result.curriculum, "Not specified");
  assert.equal(result.language, "Use my language");
  assert.equal(result.learningMode, "adventure");
});

test("preserves Indic language names that contain combining Unicode marks", () => {
  const hindi = validateLearningProfile({ subject: "Algebra", language: "हिन्दी" });
  const kannada = validateLearningProfile({ subject: "Algebra", language: "ಕನ್ನಡ" });
  assert.equal(hindi.language, "हिन्दी");
  assert.equal(kannada.language, "ಕನ್ನಡ");
});

test("accepts parenthetical and slash-separated language labels while rejecting markup", () => {
  const result = validateLearningProfile({ subject: "Algebra", language: "English (India) / ಕನ್ನಡ" });
  assert.equal(result.language, "English (India) / ಕನ್ನಡ");
  const unsafe = validateLearningProfile({ subject: "Algebra", language: "<script>alert(1)</script>" });
  assert.equal(unsafe.language, "Use my language");
});

test("accepts every supported learning mode", () => {
  for (const learningMode of ["story", "visual", "play", "adventure", "talk", "experiment"]) {
    assert.equal(validateLearningProfile({ subject: "Astronomy", learningMode }).learningMode, learningMode);
  }
});
