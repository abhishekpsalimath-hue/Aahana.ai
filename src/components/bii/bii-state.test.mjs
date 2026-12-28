import test from "node:test";
import assert from "node:assert/strict";
import { BII_STATES, canTransitionBiiState, transitionBiiState, isBiiState, BII_AGENT_TASK_STATES, canTransitionBiiAgentTaskState, transitionBiiAgentTaskState, isTerminalBiiAgentTaskState } from "./bii-state.mjs";

test("all visible Bii states are recognized", () => {
  for (const state of BII_STATES) assert.equal(isBiiState(state), true);
  assert.equal(isBiiState("unknown"), false);
});

test("Bii transitions allow normal assistant lifecycle", () => {
  assert.equal(canTransitionBiiState("idle", "wake"), true);
  assert.equal(canTransitionBiiState("wake", "listening"), true);
  assert.equal(canTransitionBiiState("listening", "thinking"), true);
  assert.equal(canTransitionBiiState("thinking", "researching"), true);
  assert.equal(canTransitionBiiState("researching", "success"), true);
  assert.equal(transitionBiiState("success", "idle"), "idle");
});

test("Bii transitions reject invalid and unknown states", () => {
  assert.equal(canTransitionBiiState("idle", "success"), false);
  assert.throws(() => transitionBiiState("idle", "success"), /Invalid Bii state transition/);
  assert.throws(() => transitionBiiState("missing", "idle"), /Unknown Bii state/);
});

test("agent task lifecycle includes planning, approval, execution and verification", () => {
  for (const state of BII_AGENT_TASK_STATES) assert.equal(typeof state, "string");
  assert.equal(canTransitionBiiAgentTaskState("queued", "planning"), true);
  assert.equal(canTransitionBiiAgentTaskState("planning", "awaiting_approval"), true);
  assert.equal(canTransitionBiiAgentTaskState("awaiting_approval", "executing"), true);
  assert.equal(canTransitionBiiAgentTaskState("executing", "verifying"), true);
  assert.equal(canTransitionBiiAgentTaskState("verifying", "completed"), true);
  assert.equal(transitionBiiAgentTaskState("verifying", "completed"), "completed");
});

test("agent task lifecycle supports pause, retry and cancellation without reopening terminal success", () => {
  assert.equal(canTransitionBiiAgentTaskState("executing", "paused"), true);
  assert.equal(canTransitionBiiAgentTaskState("paused", "executing"), true);
  assert.equal(canTransitionBiiAgentTaskState("failed", "planning"), true);
  assert.equal(canTransitionBiiAgentTaskState("queued", "cancelled"), true);
  assert.equal(isTerminalBiiAgentTaskState("completed"), true);
  assert.equal(isTerminalBiiAgentTaskState("cancelled"), true);
  assert.equal(isTerminalBiiAgentTaskState("failed"), false);
  assert.equal(canTransitionBiiAgentTaskState("completed", "executing"), false);
  assert.equal(canTransitionBiiAgentTaskState("cancelled", "planning"), false);
});

test("agent task lifecycle rejects unknown and impossible transitions", () => {
  assert.equal(canTransitionBiiAgentTaskState("queued", "completed"), false);
  assert.equal(canTransitionBiiAgentTaskState("awaiting_approval", "verifying"), false);
  assert.throws(() => transitionBiiAgentTaskState("queued", "completed"), /Invalid Bii task transition/);
  assert.throws(() => transitionBiiAgentTaskState("unknown", "queued"), /Unknown Bii task state/);
});
