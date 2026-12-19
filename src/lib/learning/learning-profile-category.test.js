import test from "node:test";
import assert from "node:assert/strict";
import { validateLearningProfile } from "./learning-profile.js";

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
