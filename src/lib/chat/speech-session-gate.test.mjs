import test from "node:test";
import assert from "node:assert/strict";
import { createSpeechSessionGate } from "./speech-session-gate.mjs";

test("accepts callbacks only from the current speech session", () => {
  const gate = createSpeechSessionGate();
  const first = gate.begin();
  assert.equal(gate.isCurrent(first), true);
  const second = gate.begin();
  assert.equal(gate.isCurrent(first), false);
  assert.equal(gate.isCurrent(second), true);
});

test("cancellation invalidates late end and error callbacks", () => {
  const gate = createSpeechSessionGate();
  const session = gate.begin();
  gate.cancel();
  assert.equal(gate.isCurrent(session), false);
});

test("a cancelled speech session cannot become current again", () => {
  const gate = createSpeechSessionGate();
  const first = gate.begin();
  gate.cancel();
  const second = gate.begin();
  assert.ok(second > first);
  assert.equal(gate.isCurrent(first), false);
  assert.equal(gate.isCurrent(second), true);
});

test("rejects malformed session tokens", () => {
  const gate = createSpeechSessionGate();
  gate.begin();
  assert.equal(gate.isCurrent(0), false);
  assert.equal(gate.isCurrent(-1), false);
  assert.equal(gate.isCurrent("1"), false);
  assert.equal(gate.isCurrent(Number.NaN), false);
});
