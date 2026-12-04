import { getNextFlowStep } from "./flow-run-orchestrator.mjs";

const RUN_STATES = new Set(["queued", "running", "waiting-approval", "succeeded", "failed", "cancelled"]);
const STEP_STATES = new Set(["queued", "running", "waiting-approval", "succeeded", "failed", "cancelled"]);

/**
 * Projects a trusted orchestration snapshot into a UI-safe read model.
 * It intentionally omits tenant identifiers, output references, error payloads,
 * provider data and credentials. It does not authorize or execute a run.
 */
export function createFlowRunView(orchestration) {
  const next = getNextFlowStep(orchestration);
  if (!next.ok || !orchestration || !RUN_STATES.has(orchestration.run?.state) ||
      !Array.isArray(orchestration.steps) || orchestration.steps.some((step) => !STEP_STATES.has(step.state))) {
    return { ok: false, error: "A trusted Flow run snapshot is required.", view: null };
  }

  const completedSteps = orchestration.steps.filter((step) => step.state === "succeeded").length;
  const totalSteps = orchestration.steps.length;
  const awaitingApproval = orchestration.run.state === "waiting-approval" ||
    orchestration.steps.some((step) => step.state === "waiting-approval");

  return {
    ok: true,
    view: Object.freeze({
      runId: orchestration.run.runId,
      workflowName: orchestration.workflow.name,
      state: orchestration.run.state,
      completedSteps,
      totalSteps,
      progressPercent: Math.round((completedSteps / totalSteps) * 100),
      awaitingApproval,
      currentStep: next.step ? Object.freeze({
        id: next.step.stepId,
        label: orchestration.workflow.steps.find((step) => step.id === next.step.stepId)?.label || "Workflow step",
        state: next.step.state,
      }) : null,
      nextStepReason: next.reason,
      externalSideEffects: false,
    }),
  };
}
