import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionBiiState, getBiiAssistantActivityState, getBiiStateLabel } from "./bii-state.mjs";

test("Bii reflects actual voice output as speaking", () => {
  assert.equal(getBiiAssistantActivityState({ speaking: true }), "speaking");
  assert.equal(getBiiStateLabel("speaking"), "Speaking");
  assert.equal(canTransitionBiiState("thinking", "speaking"), true);
  assert.equal(canTransitionBiiState("speaking", "idle"), true);
});

test("Bii activity prioritizes microphone listening over other activity", () => {
  assert.equal(getBiiAssistantActivityState({ listening: true, speaking: true, busy: true }), "listening");
});

test("Bii activity prioritizes spoken response before unrelated busy indicators", () => {
  assert.equal(getBiiAssistantActivityState({ speaking: true, busy: true, creating: true }), "speaking");
});

test("Bii maps build, creative generation, assistant work and idle accurately", () => {
  assert.equal(getBiiAssistantActivityState({ buildBusy: true, creating: true }), "executing");
  assert.equal(getBiiAssistantActivityState({ creating: true, busy: true }), "creating");
  assert.equal(getBiiAssistantActivityState({ busy: true }), "thinking");
  assert.equal(getBiiAssistantActivityState(), "idle");
});

test("Bii reflects an active server-backed research request", () => {
  assert.equal(getBiiAssistantActivityState({ researching: true, busy: true }), "researching");
  assert.equal(getBiiStateLabel("researching"), "Researching");
  assert.equal(canTransitionBiiState("thinking", "researching"), true);
  assert.equal(canTransitionBiiState("researching", "thinking"), true);
});

test("Bii research state does not override listening, speaking, build or creative activity", () => {
  assert.equal(getBiiAssistantActivityState({ listening: true, researching: true }), "listening");
  assert.equal(getBiiAssistantActivityState({ speaking: true, researching: true }), "speaking");
  assert.equal(getBiiAssistantActivityState({ buildBusy: true, researching: true }), "executing");
  assert.equal(getBiiAssistantActivityState({ creating: true, researching: true }), "creating");
});
