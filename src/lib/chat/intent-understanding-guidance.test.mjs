import test from "node:test";
import assert from "node:assert/strict";
import { INTENT_UNDERSTANDING_GUIDANCE, getIntentUnderstandingGuidance } from "./intent-understanding-guidance.mjs";

test("intent guidance accepts imperfect everyday language without demanding prompt engineering", () => {
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /fragments, very simple or childlike language/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /misspellings/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /speech-to-text mistakes/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /mixed languages/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /not as a reason to demand a better prompt/);
});

test("intent guidance resolves follow-ups from relevant conversation context", () => {
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /current message and relevant conversation context together/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /continue/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /latest explicit instruction overrides older conflicting preferences/);
});

test("intent guidance limits clarification and protects consequential actions", () => {
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /one concise clarification/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /irreversible, sensitive/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /Never guess permission/);
});

test("intent guidance requires outcome verification and truthful reporting", () => {
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /success condition/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /verify the result/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /report accurately what was completed/);
});

test("intent guidance is excluded from Student Mode and retained for general modes", () => {
  assert.deepEqual(getIntentUnderstandingGuidance("learn"), []);
  for (const mode of ["solve", "create", "write", "build", "improve"]) {
    assert.deepEqual(getIntentUnderstandingGuidance(mode), [INTENT_UNDERSTANDING_GUIDANCE]);
  }
});
