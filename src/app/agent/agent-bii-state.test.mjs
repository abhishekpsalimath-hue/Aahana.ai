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
