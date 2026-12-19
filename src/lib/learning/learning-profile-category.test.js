import test from "node:test";
import assert from "node:assert/strict";
import { validateLearningProfile, resolveLearningResumeSelection } from "./learning-profile.js";

test("uses a valid selected category to disambiguate a subject shared by categories", () => {
  const result = validateLearningProfile({
    category: "Global systems & world affairs",
    subject: "International relations",
  });

  assert.equal(result.category, "Global systems & world affairs");
  assert.equal(result.subject, "International relations");
});

test("does not trust a category that does not contain the selected subject", () => {
  const result = validateLearningProfile({
    category: "Engineering",
    subject: "Physics",
  });

  assert.equal(result.category, "Natural sciences");
});

test("rejects an ambiguous duplicate subject when no matching category is selected", () => {
  assert.equal(validateLearningProfile({ subject: "International relations" }), null);
});

test("rejects an ambiguous duplicate subject when the supplied category is invalid", () => {
  assert.equal(validateLearningProfile({
    category: "Invented category",
    subject: "International relations",
  }), null);
});

test("resume does not select the first category for an ambiguous duplicate subject", () => {
  assert.deepEqual(
    resolveLearningResumeSelection("International relations", "Missing category", "Missing category"),
    { subject: "", category: "Explore anything" },
  );
});

test("resume preserves a valid saved category for an ambiguous subject", () => {
  assert.deepEqual(
    resolveLearningResumeSelection("International relations", "Global systems & world affairs", "Missing category"),
    { subject: "International relations", category: "Global systems & world affairs" },
  );
});

test("resume uses a valid current category when the saved category is invalid", () => {
  assert.deepEqual(
    resolveLearningResumeSelection("International relations", "Missing category", "Humanities & social sciences"),
    { subject: "International relations", category: "Humanities & social sciences" },
  );
});

test("resume infers a category only when the subject has one canonical match", () => {
  assert.deepEqual(
    resolveLearningResumeSelection("Astronomy", "Missing category", "Missing category"),
    { subject: "Astronomy", category: "Natural sciences" },
  );
});
