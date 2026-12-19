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

test("accepts every supported learning mode", () => {
  for (const learningMode of ["story", "visual", "play", "adventure", "talk", "experiment"]) {
    assert.equal(validateLearningProfile({ subject: "Astronomy", learningMode }).learningMode, learningMode);
  }
});

test("preserves supported language preferences after trimming", () => {
  for (const language of ["English", "Kannada", "ಕನ್ನಡ", "हिन्दी", "தமிழ்", "English (India)", "Spanish-Modern"]) {
    assert.equal(validateLearningProfile({ subject: "Astronomy", language: `  ${language}  ` }).language, language);
  }
});

test("falls back safely for empty, malformed and overlong language preferences", () => {
  for (const language of ["", "   ", "x".repeat(36), "<script>", "English/ಕನ್ನಡ", 42, null]) {
    assert.equal(validateLearningProfile({ subject: "Astronomy", language }).language, "Use my language");
  }
});
