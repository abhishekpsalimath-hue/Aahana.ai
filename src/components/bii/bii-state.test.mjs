import test from "node:test";
import assert from "node:assert/strict";
import {
  BII_STATES,
  canTransitionBiiState,
  getBiiStateLabel,
  transitionBiiState,
} from "./bii-state.mjs";

test("Bii exposes the complete, finite interaction state set", () => {
  assert.deepEqual(BII_STATES, [
    "idle", "wake", "listening", "thinking", "researching",
    "creating", "executing", "success", "recovery", "rest",
  ]);
});

test("valid task transitions are accepted", () => {
  assert.equal(canTransitionBiiState("idle", "wake"), true);
  assert.equal(canTransitionBiiState("thinking", "researching"), true);
  assert.equal(canTransitionBiiState("executing", "success"), true);
  assert.equal(transitionBiiState("executing", "success"), "success");
});

test("unsafe or nonsensical transitions are rejected", () => {
  assert.equal(canTransitionBiiState("idle", "success"), false);
  assert.equal(canTransitionBiiState("rest", "executing"), false);
  assert.throws(() => transitionBiiState("idle", "success"), /Invalid Bii state transition/);
  assert.throws(() => transitionBiiState("unknown", "idle"), /Unknown Bii state/);
});

test("state labels are human-readable and safe for UI status text", () => {
  assert.equal(getBiiStateLabel("listening"), "Listening");
  assert.equal(getBiiStateLabel("recovery"), "Needs attention");
  assert.equal(getBiiStateLabel("not-a-state"), "Available");
});
