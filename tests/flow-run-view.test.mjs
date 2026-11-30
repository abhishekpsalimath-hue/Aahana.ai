import test from "node:test";
import assert from "node:assert/strict";
import { createFlowOrchestration, transitionFlowOrchestration } from "../src/lib/flow/flow-run-orchestrator.mjs";
import { createFlowRunView } from "../src/lib/flow/flow-run-view.mjs";

const create = () => createFlowOrchestration({
  workflow: {
    id: "daily-summary",
    name: "Daily summary",
    steps: [
      { id: "trigger", type: "trigger", label: "Weekday schedule" },
      { id: "collect", type: "action", operation: "collect_sample_data", label: "Collect approved source data" },
      { id: "approval", type: "approval", label: "Human approval" },
    ],
  },
  runId: "run_001",
  tenantId: "tenant_001",
  now: "2026-11-30T10:00:00.000Z",
});

test("projects a queued orchestration into a UI-safe run summary", () => {
  const result = createFlowRunView(create().orchestration);
  assert.equal(result.ok, true);
  assert.deepEqual(result.view, {
    runId: "run_001",
    workflowName: "Daily summary",
    state: "queued",
    completedSteps: 0,
    totalSteps: 3,
    progressPercent: 0,
    awaitingApproval: false,
    currentStep: { id: "trigger", label: "Weekday schedule", state: "queued" },
    nextStepReason: "Ready for an explicitly supplied step result.",
    externalSideEffects: false,
  });
  assert.equal("tenantId" in result.view, false);
  assert.equal("outputRef" in result.view, false);
});

test("projects progress without exposing opaque outputs or tenant data", () => {
  let state = create().orchestration;
  state = transitionFlowOrchestration(state, "trigger", "running").orchestration;
  state = transitionFlowOrchestration(state, "trigger", "succeeded", { outputRef: "vault:refs/trigger" }).orchestration;
  const result = createFlowRunView(state);
  assert.equal(result.ok, true);
  assert.equal(result.view.completedSteps, 1);
  assert.equal(result.view.progressPercent, 33);
  assert.equal(result.view.currentStep.id, "collect");
  assert.equal(JSON.stringify(result.view).includes("vault:refs/trigger"), false);
  assert.equal(JSON.stringify(result.view).includes("tenant_001"), false);
});

test("fails closed for forged snapshots", () => {
  const state = create().orchestration;
  const forged = Object.freeze({ ...state, run: Object.freeze({ ...state.run }) });
  const result = createFlowRunView(forged);
  assert.equal(result.ok, false);
  assert.equal(result.view, null);
});
