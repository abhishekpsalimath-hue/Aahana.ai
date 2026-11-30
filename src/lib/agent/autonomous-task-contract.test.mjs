import test from "node:test";
import assert from "node:assert/strict";
import {
  AUTONOMOUS_CAPABILITIES,
  authorizeAutonomousCapability,
  createAutonomousTask,
  transitionAutonomousTask,
} from "./autonomous-task-contract.mjs";

const base = {
  id: "daily-brief",
  tenantId: "tenant-a",
  ownerId: "user-a",
  title: "Prepare my daily brief",
  description: "Review approved workspace sources and prepare a concise summary.",
  capabilities: ["read-workspace", "draft-content"],
};

test("creates a bounded task with safe defaults and immutable capabilities", () => {
  const result = createAutonomousTask(base, { now: "2026-11-30T10:00:00.000Z" });
  assert.equal(result.ok, true);
  assert.equal(result.task.state, "queued");
  assert.equal(result.task.attempt, 0);
  assert.equal(result.task.maxAttempts, 3);
  assert.equal(result.task.approval.status, "not-required");
  assert.equal(Object.isFrozen(result.task.capabilities), true);
});

test("marks high-impact capabilities as approval-gated", () => {
  const result = createAutonomousTask({
    ...base,
    capabilities: ["read-workspace", "send-external-message"],
  });
  assert.equal(result.ok, true);
  assert.equal(result.task.approval.required, true);
  assert.equal(result.task.approval.status, "not-requested");
});

test("rejects malformed task payloads and unsupported capabilities", () => {
  assert.equal(createAutonomousTask({ ...base, extra: true }).ok, false);
  assert.equal(createAutonomousTask({ ...base, capabilities: ["extract-secrets"] }).ok, false);
  assert.equal(createAutonomousTask({ ...base, title: " " }).ok, false);
});

test("enforces tenant isolation and explicit approval", () => {
  assert.equal(authorizeAutonomousCapability({
    capability: "read-workspace", taskTenantId: "tenant-a", actorTenantId: "tenant-b",
  }).allowed, false);
  const gated = authorizeAutonomousCapability({
    capability: "send-external-message", taskTenantId: "tenant-a", actorTenantId: "tenant-a",
  });
  assert.equal(gated.allowed, false);
  assert.equal(gated.approvalRequired, true);
  assert.equal(authorizeAutonomousCapability({
    capability: "send-external-message", taskTenantId: "tenant-a", actorTenantId: "tenant-a",
    approvalGranted: true,
  }).allowed, true);
});

test("critical actions require both approval and step-up verification", () => {
  const denied = authorizeAutonomousCapability({
    capability: "deploy-production", taskTenantId: "tenant-a", actorTenantId: "tenant-a",
    approvalGranted: true,
  });
  assert.equal(denied.allowed, false);
  assert.match(denied.reason, /step-up/u);
  assert.equal(authorizeAutonomousCapability({
    capability: "deploy-production", taskTenantId: "tenant-a", actorTenantId: "tenant-a",
    approvalGranted: true, stepUpVerified: true,
  }).allowed, true);
});

test("task lifecycle requires explicit approval to resume and blocks invalid transitions", () => {
  const created = createAutonomousTask(base).task;
  const running = transitionAutonomousTask(created, "running");
  assert.equal(running.task.attempt, 1);
  const waiting = transitionAutonomousTask(running.task, "awaiting-approval");
  assert.equal(waiting.ok, true);
  assert.equal(transitionAutonomousTask(waiting.task, "queued").ok, false);
  const resumed = transitionAutonomousTask(waiting.task, "queued", { approvalGranted: true });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.task.approval.status, "granted");
  assert.equal(transitionAutonomousTask(resumed.task, "succeeded").ok, false);
});

test("failed task retries require an idempotency key and stop after three attempts", () => {
  const created = createAutonomousTask(base).task;
  const firstRun = transitionAutonomousTask(created, "running").task;
  const failed = transitionAutonomousTask(firstRun, "failed").task;
  assert.equal(transitionAutonomousTask(failed, "queued").ok, false);
  const queued = transitionAutonomousTask(failed, "queued", { retryKey: "retry-0001" });
  assert.equal(queued.ok, true);
  const secondRun = transitionAutonomousTask(queued.task, "running").task;
  const secondFailed = transitionAutonomousTask(secondRun, "failed").task;
  assert.equal(transitionAutonomousTask(secondFailed, "queued", { retryKey: "retry-0001" }).ok, true);
  assert.equal(transitionAutonomousTask(secondFailed, "queued", { retryKey: "retry-0002" }).task.lastRetryKey, "retry-0002");
  const queuedAgain = transitionAutonomousTask(secondFailed, "queued", { retryKey: "retry-0002" });
  const thirdRun = transitionAutonomousTask(queuedAgain.task, "running").task;
  const thirdFailed = transitionAutonomousTask(thirdRun, "failed").task;
  assert.equal(transitionAutonomousTask(thirdFailed, "queued", { retryKey: "retry-0003" }).ok, false);
  assert.equal(Object.keys(AUTONOMOUS_CAPABILITIES).length > 0, true);
});
