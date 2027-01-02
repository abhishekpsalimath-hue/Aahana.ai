import test from "node:test";
import assert from "node:assert/strict";
import { resolveAgentBiiPresentation } from "./agent-bii-state.mjs";

test("Bii shows working only when a persisted task is claimed without claiming approval", () => {
  assert.deepEqual(resolveAgentBiiPresentation([{ task: { state: "claimed" } }]), {
    state: "executing", label: "Working on a task",
  });
});

test("owner review and failed or blocked tasks show recovery, not execution", () => {
  assert.equal(resolveAgentBiiPresentation([{ task: { state: "awaiting-owner-review" } }]).state, "recovery");
  assert.equal(resolveAgentBiiPresentation([{ task: { state: "failed" } }]).state, "recovery");
  assert.equal(resolveAgentBiiPresentation([{ task: { state: "blocked" } }]).state, "recovery");
});

test("queued and checkpointed tasks do not falsely show active execution", () => {
  assert.equal(resolveAgentBiiPresentation([{ task: { state: "queued" } }]).state, "idle");
  assert.equal(resolveAgentBiiPresentation([{ task: { state: "checkpointed" } }]).state, "idle");
  assert.deepEqual(resolveAgentBiiPresentation([{ task: { state: "cancelled" } }]), {
    state: "idle", label: "Task cancelled",
  });
});

test("busy queue operations show thinking and unavailable service takes precedence", () => {
  assert.equal(resolveAgentBiiPresentation([], { busy: true }).state, "thinking");
  assert.equal(resolveAgentBiiPresentation([], { busy: true, serviceUnavailable: true }).state, "recovery");
});

test("Bii falls back to idle for empty or malformed queue records", () => {
  assert.deepEqual(resolveAgentBiiPresentation(null), { state: "idle", label: "Agent standing by" });
  assert.deepEqual(resolveAgentBiiPresentation([{ task: null }]), { state: "idle", label: "Agent standing by" });
});

test("active work and review states outrank historical completed records", () => {
  assert.equal(resolveAgentBiiPresentation([
    { task: { state: "completed" } },
    { task: { state: "claimed" } },
  ]).state, "executing");
});

test("accessor-backed task state and option fields are never invoked", () => {
  let taskGetterCalls = 0;
  let optionGetterCalls = 0;
  const task = {};
  Object.defineProperty(task, "state", { get() { taskGetterCalls += 1; return "claimed"; } });
  const options = {};
  Object.defineProperty(options, "busy", { get() { optionGetterCalls += 1; return true; } });
  assert.deepEqual(resolveAgentBiiPresentation([{ task }], options), {
    state: "idle", label: "Agent standing by",
  });
  assert.equal(taskGetterCalls, 0);
  assert.equal(optionGetterCalls, 0);
});

test("inherited readiness-like task state is ignored", () => {
  const task = Object.create({ state: "claimed" });
  assert.equal(resolveAgentBiiPresentation([{ task }]).state, "idle");
});

test("proxy reflection failures fail closed without escaping into the workspace", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("blocked"); } });
  const records = new Proxy([], { getOwnPropertyDescriptor() { throw new Error("blocked"); } });
  assert.deepEqual(resolveAgentBiiPresentation([{ task: hostile }]), {
    state: "idle", label: "Agent standing by",
  });
  assert.deepEqual(resolveAgentBiiPresentation(records), {
    state: "idle", label: "Agent standing by",
  });
  assert.deepEqual(resolveAgentBiiPresentation([], new Proxy({}, { getPrototypeOf() { throw new Error("blocked"); } })), {
    state: "idle", label: "Agent standing by",
  });
});
