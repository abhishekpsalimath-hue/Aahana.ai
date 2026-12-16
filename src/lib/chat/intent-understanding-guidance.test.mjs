import test from "node:test";
import assert from "node:assert/strict";
import { INTENT_UNDERSTANDING_GUIDANCE, getIntentUnderstandingGuidance } from "./intent-understanding-guidance.mjs";

test("guidance covers imperfect language and contextual follow-ups", () => {
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /typos, missing punctuation/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /short follow-ups/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /latest correction/);
});

test("guidance proceeds on safe assumptions but gates consequential actions", () => {
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /safe, reversible assumption/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /payments, purchases, publication, deletion/);
  assert.match(INTENT_UNDERSTANDING_GUIDANCE, /obtain required approval/);
});

test("Student Mode is excluded while general Assistance modes receive guidance", () => {
  assert.deepEqual(getIntentUnderstandingGuidance("learn"), []);
  for (const mode of ["solve", "create", "write", "build", "improve"]) {
    assert.deepEqual(getIntentUnderstandingGuidance(mode), [INTENT_UNDERSTANDING_GUIDANCE]);
  }
});
