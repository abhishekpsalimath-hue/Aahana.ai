import test from "node:test";
import assert from "node:assert/strict";
import { createFlowStepRun, transitionFlowStepRun } from "../src/lib/flow/flow-step-run-contract.mjs";

const create = (overrides = {}) => createFlowStepRun({
  stepId: "step_1",
  runId: "run_1",
  tenantId: "tenant_1",
  idempotent: false,
  approvalRequired: false,
  ...overrides,
});

test("creates a bounded immutable step execution record with explicit policies", () => {
  const result = create();
  assert.equal(result.ok, true);
  assert.equal(result.step.state, "queued");
  assert.equal(result.step.attempt, 0);
  assert.equal(result.step.maxAttempts, 3);
  assert.equal(Object.isFrozen(result.step), true);
  assert.equal(create({ extra: "raw payload" }).ok, false);
  assert.equal(create({ idempotent: "yes" }).ok, false);
});

test("step lifecycle records attempts and accepts only opaque output references", () => {
  const running = transitionFlowStepRun(create().step, "running");
  assert.equal(running.step.attempt, 1);
  const done = transitionFlowStepRun(running.step, "succeeded", { outputRef: "vault:outputs/report_1" });
  assert.equal(done.ok, true);
  assert.equal(done.step.outputRef, "vault:outputs/report_1");
  assert.equal(transitionFlowStepRun(running.step, "succeeded", { outputRef: "private report contents" }).ok, false);
});

test("non-idempotent retries require a fresh bounded key and stop after three attempts", () => {
  let step = create().step;
  step = transitionFlowStepRun(step, "running").step;
  step = transitionFlowStepRun(step, "failed", { errorCode: "PROVIDER_TIMEOUT" }).step;
  assert.equal(transitionFlowStepRun(step, "queued").ok, false);
  step = transitionFlowStepRun(step, "queued", { idempotencyKey: "flow-step-retry-001" }).step;
  step = transitionFlowStepRun(step, "running").step;
  step = transitionFlowStepRun(step, "failed", { errorCode: "PROVIDER_TIMEOUT" }).step;
  assert.equal(transitionFlowStepRun(step, "queued", { idempotencyKey: "flow-step-retry-001" }).ok, false);
  step = transitionFlowStepRun(step, "queued", { idempotencyKey: "flow-step-retry-002" }).step;
  step = transitionFlowStepRun(step, "running").step;
  step = transitionFlowStepRun(step, "failed").step;
  assert.equal(transitionFlowStepRun(step, "queued", { idempotencyKey: "flow-step-retry-003" }).ok, false);
});

test("approval-required steps cannot resume without an explicit approval decision", () => {
  const waiting = transitionFlowStepRun(create({ approvalRequired: true }).step, "running");
  const needsApproval = transitionFlowStepRun(waiting.step, "waiting-approval");
  assert.equal(needsApproval.ok, true);
  assert.equal(transitionFlowStepRun(needsApproval.step, "queued").ok, false);
  const resumed = transitionFlowStepRun(needsApproval.step, "queued", { approvalGranted: true });
  assert.equal(resumed.ok, true);
  const resumedRun = transitionFlowStepRun(resumed.step, "running");
  assert.equal(transitionFlowStepRun(resumedRun.step, "succeeded", { outputRef: "vault:outputs/approved" }).ok, true);
});

test("step records reject malformed, accessor-backed and forged state", () => {
  const getter = {};
  Object.defineProperty(getter, "stepId", { enumerable: true, get() { return "step_1"; } });
  assert.equal(createFlowStepRun(getter).ok, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(createFlowStepRun(hostile).ok, false);
  const forged = { ...create().step, attempt: 99 };
  assert.equal(transitionFlowStepRun(forged, "running").ok, false);
  const forgedLimit = { ...create().step, maxAttempts: 999 };
  assert.equal(transitionFlowStepRun(forgedLimit, "running").ok, false);
  const gated = create({ approvalRequired: true }).step;
  const unapprovedRun = transitionFlowStepRun(gated, "running").step;
  assert.equal(transitionFlowStepRun(unapprovedRun, "succeeded", { outputRef: "vault:outputs/no" }).ok, false);
});
