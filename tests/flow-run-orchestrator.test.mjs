import test from "node:test";
import assert from "node:assert/strict";
import {
  createFlowOrchestration,
  getNextFlowStep,
  transitionFlowOrchestration,
} from "../src/lib/flow/flow-run-orchestrator.mjs";

const workflow = () => ({
  id: "daily-summary",
  name: "Daily summary",
  steps: [
    { id: "trigger", type: "trigger", label: "Weekday schedule" },
    { id: "collect", type: "action", operation: "collect_sample_data", label: "Collect approved source data" },
    { id: "draft", type: "action", operation: "prepare_draft", label: "Prepare draft" },
    { id: "approval", type: "approval", label: "Human approval" },
  ],
});
const create = (overrides = {}) => createFlowOrchestration({
  workflow: workflow(), runId: "run_001", tenantId: "tenant_001",
  now: "2026-11-30T10:00:00.000Z", ...overrides,
});

test("creates an immutable tenant-bound orchestration snapshot from a validated workflow", () => {
  const result = create();
  assert.equal(result.ok, true);
  assert.equal(result.externalSideEffects, false);
  assert.equal(result.orchestration.steps.length, 4);
  assert.equal(Object.isFrozen(result.orchestration), true);
  assert.equal(Object.isFrozen(result.orchestration.workflow.steps[0]), true);
  assert.equal(getNextFlowStep(result.orchestration).step.stepId, "trigger");
});

test("rejects invalid workflow definitions and unsafe tenant/run identifiers", () => {
  const invalid = workflow();
  invalid.steps[1].operation = "run_shell";
  assert.equal(create({ workflow: invalid }).ok, false);
  assert.equal(create({ tenantId: "../other-tenant" }).ok, false);
});

test("orchestrates sequential step completion and keeps the run lifecycle synchronized", () => {
  let state = create().orchestration;
  assert.equal(transitionFlowOrchestration(state, "collect", "running").ok, false);
  state = transitionFlowOrchestration(state, "trigger", "running").orchestration;
  state = transitionFlowOrchestration(state, "trigger", "succeeded", { outputRef: "vault:refs/trigger" }).orchestration;
  assert.equal(getNextFlowStep(state).step.stepId, "collect");
  state = transitionFlowOrchestration(state, "collect", "running").orchestration;
  state = transitionFlowOrchestration(state, "collect", "succeeded", { outputRef: "vault:refs/collected" }).orchestration;
  assert.equal(getNextFlowStep(state).step.stepId, "draft");
  assert.equal(state.run.state, "running");
});

test("approval-required actions and final approval gate pause until explicit approval", () => {
  let state = create().orchestration;
  state = transitionFlowOrchestration(state, "trigger", "running").orchestration;
  state = transitionFlowOrchestration(state, "trigger", "succeeded").orchestration;
  state = transitionFlowOrchestration(state, "collect", "running").orchestration;
  state = transitionFlowOrchestration(state, "collect", "succeeded").orchestration;
  state = transitionFlowOrchestration(state, "draft", "running").orchestration;
  state = transitionFlowOrchestration(state, "draft", "waiting-approval").orchestration;
  assert.equal(state.run.state, "waiting-approval");
  assert.equal(getNextFlowStep(state).step, null);
  assert.equal(transitionFlowOrchestration(state, "draft", "queued").ok, false);
  state = transitionFlowOrchestration(state, "draft", "queued", { approvalGranted: true }).orchestration;
  state = transitionFlowOrchestration(state, "draft", "running").orchestration;
  state = transitionFlowOrchestration(state, "draft", "succeeded", { outputRef: "vault:refs/draft" }).orchestration;
  state = transitionFlowOrchestration(state, "approval", "running").orchestration;
  state = transitionFlowOrchestration(state, "approval", "waiting-approval").orchestration;
  state = transitionFlowOrchestration(state, "approval", "queued", { approvalGranted: true }).orchestration;
  state = transitionFlowOrchestration(state, "approval", "running").orchestration;
  state = transitionFlowOrchestration(state, "approval", "succeeded").orchestration;
  assert.equal(state.run.state, "succeeded");
  assert.equal(getNextFlowStep(state).reason, "Workflow completed.");
});

test("rejects cross-tenant, unknown-step, forged and out-of-order transitions", () => {
  const state = create().orchestration;
  assert.equal(transitionFlowOrchestration(state, "not-in-run", "running").ok, false);
  const forgedStep = Object.freeze({ ...state.steps[0], tenantId: "tenant_other" });
  const forged = Object.freeze({ ...state, steps: Object.freeze([forgedStep, ...state.steps.slice(1)]) });
  assert.equal(getNextFlowStep(forged).ok, false);
  const altered = Object.freeze({ ...state, workflow: Object.freeze({ ...state.workflow, name: "Changed" }) });
  assert.equal(getNextFlowStep(altered).ok, false);
});

test("does not accept raw output or error payloads", () => {
  const state = create().orchestration;
  const running = transitionFlowOrchestration(state, "trigger", "running").orchestration;
  assert.equal(transitionFlowOrchestration(running, "trigger", "succeeded", { outputRef: "customer@example.com" }).ok, false);
  assert.equal(transitionFlowOrchestration(running, "trigger", "failed", { errorCode: "provider failed with secret" }).ok, false);
});
