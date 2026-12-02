import test from "node:test";
import assert from "node:assert/strict";
import { buildLearningProfileGuidance, normalizeLearningProfile } from "./learning-profile.mjs";

test("normalizes a valid learner profile for the server-side tutor", () => {
  const profile = normalizeLearningProfile({
    gradeBand: "secondary",
    schoolGrade: "10",
    subject: "  Physics  ",
    curriculum: "CBSE",
    language: "Kannada",
    learningMode: "visual",
  });
  assert.deepEqual(profile, {
    gradeBand: "secondary",
    schoolGrade: "10",
    subject: "Physics",
    curriculum: "CBSE",
    language: "Kannada",
    learningMode: "visual",
  });
});

test("uses safe defaults for unknown profile options and bounds free-form fields", () => {
  const profile = normalizeLearningProfile({
    gradeBand: "root",
    schoolGrade: "99",
    subject: "  " + "x".repeat(150),
    curriculum: "Invented board",
    language: "Invented language",
    learningMode: "execute-tools",
  });
  assert.equal(profile.gradeBand, "not-sure");
  assert.equal(profile.schoolGrade, "");
  assert.equal(profile.subject.length, 100);
  assert.equal(profile.curriculum, "Not specified");
  assert.equal(profile.language, "Use my language");
  assert.equal(profile.learningMode, "adventure");
});

test("removes control characters and collapses whitespace from the topic label", () => {
  const profile = normalizeLearningProfile({ subject: "  Biology\n\t basics  " });
  assert.equal(profile.subject, "Biology basics");
});

test("rejects missing, array and primitive profile payloads", () => {
  assert.equal(normalizeLearningProfile(null), null);
  assert.equal(normalizeLearningProfile([]), null);
  assert.equal(normalizeLearningProfile("secondary"), null);
});

test("builds explicit curriculum and language guidance without claiming unspecified alignment", () => {
  const profile = normalizeLearningProfile({
    gradeBand: "primary",
    schoolGrade: "5",
    subject: "Mathematics",
    curriculum: "Not specified",
    language: "Use my language",
    learningMode: "play",
  });
  const guidance = buildLearningProfileGuidance(profile);
  assert.match(guidance, /Mathematics/);
  assert.match(guidance, /Grade 5/);
  assert.match(guidance, /do not claim official curriculum alignment/);
  assert.match(guidance, /Follow the language used by the learner/);
  assert.match(guidance, /Play & Solve/);
});

test("does not invent a learner's age, grade, curriculum or language preference", () => {
  const profile = normalizeLearningProfile({ subject: "Science", learningMode: "adventure" });
  const guidance = buildLearningProfileGuidance(profile);
  assert.match(guidance, /Learning stage: Not provided/);
  assert.match(guidance, /School grade: Not provided/);
  assert.match(guidance, /Curriculum: Not provided/);
  assert.match(guidance, /Follow the language used by the learner/);
  assert.match(guidance, /do not guess the learner's age or school level/);
  assert.match(guidance, /do not claim official curriculum alignment/);
});
