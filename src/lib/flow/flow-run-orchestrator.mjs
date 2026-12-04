import { validateWorkflow } from "./workflow-model.mjs";
import { createFlowRun, transitionFlowRun } from "./flow-engine-contract.mjs";
import { createFlowStepRun, transitionFlowStepRun } from "./flow-step-run-contract.mjs";

const APPROVAL_OPERATIONS = new Set(["prepare_draft", "notify_owner"]);
const ORCHESTRATION_KEYS = new Set(["run", "workflow", "steps"]);
const RUN_KEYS = new Set(["runId", "workflowId", "tenantId", "state", "attempt", "createdAt", "updatedAt", "externalSideEffectsStarted", "approvalRequired"]);
const RUN_STATES = new Set(["queued", "running", "waiting-approval", "succeeded", "failed", "cancelled"]);
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u;
const TRUSTED_SNAPSHOTS = new WeakSet();

function isPlainRecord(value, keys, exactKeys = true) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    const ownKeys = Reflect.ownKeys(value);
    if ((exactKeys && ownKeys.length !== keys.size) || ownKeys.some((key) => typeof key !== "string" || !keys.has(key))) return false;
    return ownKeys.every((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return Boolean(descriptor && Object.hasOwn(descriptor, "value"));
    });
  } catch {
    return false;
  }
}

function snapshotWorkflow(workflow) {
  return Object.freeze({
    id: workflow.id,
    name: workflow.name,
    steps: Object.freeze(workflow.steps.map((step) => Object.freeze({
      id: step.id,
      type: step.type,
      label: step.label,
      ...(step.type === "action" ? { operation: step.operation } : {}),
    }))),
  });
}

function deriveRunState(steps) {
  if (steps.every((step) => step.state === "succeeded")) return "succeeded";
  if (steps.some((step) => step.state === "waiting-approval")) return "waiting-approval";
  if (steps.some((step) => step.state === "failed")) return "failed";
  if (steps.some((step) => step.state === "cancelled")) return "cancelled";
  return steps.some((step) => step.state === "running" || step.state === "succeeded") ? "running" : "queued";
}

/**
 * Creates an isolated, deterministic orchestration snapshot. This coordinates
 * contracts only: it does not execute operations, call providers, persist data,
 * schedule work, or perform external side effects.
 */
export function createFlowOrchestration({ workflow, runId, tenantId, now } = {}) {
  const validation = validateWorkflow(workflow);
  if (!validation.valid) {
    return { ok: false, error: "Workflow did not pass validation.", details: validation.errors, orchestration: null };
  }
  if (![runId, tenantId].every((value) => typeof value === "string" && SAFE_ID.test(value))) {
    return { ok: false, error: "Run and tenant identifiers must be valid bounded IDs.", orchestration: null };
  }
  const runResult = createFlowRun({ runId, workflowId: workflow.id, tenantId, ...(now ? { now } : {}) });
  if (!runResult.ok) return { ok: false, error: runResult.error, orchestration: null };
  const steps = [];
  for (const definition of workflow.steps) {
    const result = createFlowStepRun({
      stepId: definition.id,
      runId,
      tenantId,
      idempotent: definition.type !== "action" || !APPROVAL_OPERATIONS.has(definition.operation),
      approvalRequired: definition.type === "approval" ||
        (definition.type === "action" && APPROVAL_OPERATIONS.has(definition.operation)),
    });
    if (!result.ok) return { ok: false, error: "A workflow step could not be initialized safely.", orchestration: null };
    steps.push(result.step);
  }
  const orchestration = Object.freeze({
    run: runResult.run,
    workflow: snapshotWorkflow(workflow),
    steps: Object.freeze(steps),
  });
  TRUSTED_SNAPSHOTS.add(orchestration);
  return { ok: true, orchestration, externalSideEffects: false };
}

function validateOrchestration(orchestration) {
  if (!TRUSTED_SNAPSHOTS.has(orchestration) || !isPlainRecord(orchestration, ORCHESTRATION_KEYS) ||
      !Object.isFrozen(orchestration) || !Object.isFrozen(orchestration.steps) ||
      !Object.isFrozen(orchestration.workflow) || !Object.isFrozen(orchestration.workflow.steps)) return false;
  const { run, workflow, steps } = orchestration;
  if (!isPlainRecord(run, RUN_KEYS) || !Object.isFrozen(run) ||
      ![run.runId, run.workflowId, run.tenantId].every((value) => typeof value === "string" && SAFE_ID.test(value)) ||
      run.workflowId !== workflow.id || !RUN_STATES.has(run.state) ||
      !Number.isInteger(run.attempt) || run.attempt < 0 || run.attempt > 3 ||
      typeof run.createdAt !== "string" || !Number.isFinite(Date.parse(run.createdAt)) ||
      typeof run.updatedAt !== "string" || !Number.isFinite(Date.parse(run.updatedAt)) ||
      run.externalSideEffectsStarted !== false || run.approvalRequired !== false ||
      !validateWorkflow(workflow).valid || steps.length !== workflow.steps.length) return false;
  return steps.every((step, index) =>
    Object.isFrozen(step) &&
    step.stepId === workflow.steps[index].id &&
    step.runId === run.runId &&
    step.tenantId === run.tenantId
  );
}

/** Returns the first step that may be acted on, or a stable blocked reason. */
export function getNextFlowStep(orchestration) {
  if (!validateOrchestration(orchestration)) {
    return { ok: false, step: null, reason: "Orchestration snapshot is invalid or has been modified." };
  }
  const index = orchestration.steps.findIndex((step) => step.state !== "succeeded");
  if (index === -1) return { ok: true, step: null, reason: "Workflow completed." };
  const step = orchestration.steps[index];
  if (step.state === "queued") {
    if (index > 0 && orchestration.steps[index - 1].state !== "succeeded") {
      return { ok: true, step: null, reason: "A previous workflow step must finish first." };
    }
    return { ok: true, step, reason: "Ready for an explicitly supplied step result." };
  }
  if (step.state === "waiting-approval") return { ok: true, step: null, reason: "Human approval is required before this step can resume." };
  if (step.state === "running") return { ok: true, step, reason: "This step is awaiting an explicit result." };
  if (step.state === "failed") return { ok: true, step: null, reason: "This workflow requires an explicit retry decision or manual review." };
  return { ok: true, step: null, reason: "This workflow step is not runnable." };
}

/**
 * Applies one explicit state transition to the next sequential step. Callers
 * must provide opaque output references and stable error codes, never payloads.
 */
export function transitionFlowOrchestration(orchestration, stepId, nextState, options = {}) {
  if (!validateOrchestration(orchestration)) {
    return { ok: false, error: "Orchestration snapshot is invalid or has been modified.", orchestration: null };
  }
  if (typeof stepId !== "string" || !SAFE_ID.test(stepId) ||
      !isPlainRecord(options, new Set(["approvalGranted", "idempotencyKey", "outputRef", "errorCode"]), false)) {
    return { ok: false, error: "Step transition input is invalid.", orchestration: null };
  }
  const index = orchestration.steps.findIndex((step) => step.stepId === stepId);
  if (index < 0) return { ok: false, error: "Step does not belong to this workflow run.", orchestration: null };
  const next = getNextFlowStep(orchestration);
  const currentStep = orchestration.steps[index];
  const isExplicitGateDecision = currentStep.state === "waiting-approval" || currentStep.state === "failed";
  if (!next.ok || (next.step?.stepId !== stepId && !isExplicitGateDecision)) {
    return { ok: false, error: next.reason || "Workflow steps must advance in sequence.", orchestration: null };
  }
  const stepResult = transitionFlowStepRun(orchestration.steps[index], nextState, options);
  if (!stepResult.ok) return { ok: false, error: stepResult.error, orchestration: null };

  const steps = orchestration.steps.map((step, stepIndex) => stepIndex === index ? stepResult.step : step);
  const derivedState = deriveRunState(steps);
  let run = orchestration.run;
  if (run.state !== derivedState) {
    const transition = run.state === "queued" && derivedState === "running"
      ? transitionFlowRun(run, "running")
      : run.state === "running" && ["waiting-approval", "succeeded", "failed", "cancelled"].includes(derivedState)
        ? transitionFlowRun(run, derivedState)
        : run.state === "waiting-approval" && derivedState === "running"
          ? transitionFlowRun(run, "running", { approvalGranted: options.approvalGranted === true })
          : run.state === "failed" && derivedState === "running"
            ? transitionFlowRun(transitionFlowRun(run, "queued").run, "running")
            : null;
    if (!transition?.ok) return { ok: false, error: transition?.error || "Run lifecycle could not follow the step transition.", orchestration: null };
    run = transition.run;
  }
  const nextOrchestration = Object.freeze({ run, workflow: orchestration.workflow, steps: Object.freeze(steps) });
  TRUSTED_SNAPSHOTS.add(nextOrchestration);
  return { ok: true, orchestration: nextOrchestration, externalSideEffects: false };
}
