const STEP_TYPES = new Set(["assistant", "approval", "delay", "internal"]);
const ACTION_SCOPES = new Set(["read-only", "draft-change"]);
const TERMINAL_STATES = new Set(["succeeded", "failed", "blocked", "cancelled"]);
const MAX_STEPS = 20;
const freeze = (value) => Object.freeze(value);

function text(value, name, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(name + " must be non-empty text of at most " + max + " characters.");
  }
  return value.trim();
}
function id(value, name) {
  const result = text(value, name, 100);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(result)) throw new TypeError(name + " must be a stable identifier.");
  return result;
}
function time(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(name + " must be a non-negative integer timestamp.");
  return value;
}
function exactKeys(value, allowed, name) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some((key) => !allowed.includes(key))) {
    throw new TypeError(name + " contains unsupported fields.");
  }
}
function evidence(value) {
  const ref = text(value, "evidenceRef", 300);
  const separator = ref.indexOf("://");
  const scheme = separator > 0 ? ref.slice(0, separator) : "";
  const resource = separator > 0 ? ref.slice(separator + 3) : "";
  if (!["ci", "pr", "commit", "artifact", "test", "report", "approval", "run"].includes(scheme) ||
      !/^[A-Za-z0-9._~:/-]{1,280}$/.test(resource)) {
    throw new TypeError("evidenceRef must be a bounded opaque evidence reference.");
  }
  return ref;
}

export function validateFlowDefinition(input) {
  exactKeys(input, ["flowId", "ownerId", "name", "description", "steps", "createdAt"], "Flow definition");
  const flowId = id(input.flowId, "flowId");
  const ownerId = id(input.ownerId, "ownerId");
  const name = text(input.name, "name", 120);
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length > 1000) throw new RangeError("description must be at most 1000 characters.");
  time(input.createdAt, "createdAt");
  if (!Array.isArray(input.steps) || input.steps.length < 1 || input.steps.length > MAX_STEPS) {
    throw new RangeError("A Flow must contain between 1 and 20 steps.");
  }
  const seen = new Set();
  const steps = input.steps.map((step, index) => {
    exactKeys(step, ["stepId", "type", "title", "description", "actionScope", "timeoutMs", "maxAttempts"], "Step " + index);
    const stepId = id(step.stepId, "stepId");
    if (seen.has(stepId)) throw new Error("Flow step IDs must be unique.");
    seen.add(stepId);
    if (!STEP_TYPES.has(step.type)) throw new Error("Flow step type is not registered.");
    const actionScope = step.actionScope === undefined ? "read-only" : step.actionScope;
    if (!ACTION_SCOPES.has(actionScope)) throw new Error("Flow action scope is not permitted.");
    const timeoutMs = step.timeoutMs === undefined ? 30_000 : step.timeoutMs;
    const maxAttempts = step.maxAttempts === undefined ? 1 : step.maxAttempts;
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 5 * 60_000) {
      throw new RangeError("Step timeout must be between 1 second and 5 minutes.");
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3) {
      throw new RangeError("Step maxAttempts must be between 1 and 3.");
    }
    return freeze({
      stepId, type: step.type,
      title: text(step.title, "step.title", 120),
      description: typeof step.description === "string" ? step.description.slice(0, 800) : "",
      actionScope, timeoutMs, maxAttempts,
      requiresOwnerApproval: actionScope === "draft-change" || step.type === "approval",
    });
  });
  return freeze({ flowId, ownerId, name, description, createdAt: input.createdAt, steps: freeze(steps) });
}

export function createFlowRun({ definition, runId, idempotencyKey, now = Date.now(), maxAttempts = 3 } = {}) {
  const flow = validateFlowDefinition(definition);
  const at = time(now, "now");
  const attemptLimit = maxAttempts;
  if (!Number.isInteger(attemptLimit) || attemptLimit < 1 || attemptLimit > 3) {
    throw new RangeError("Flow run maxAttempts must be between 1 and 3.");
  }
  return freeze({
    runId: id(runId, "runId"),
    flowId: flow.flowId,
    ownerId: flow.ownerId,
    idempotencyKey: text(idempotencyKey, "idempotencyKey", 180),
    state: "queued",
    revision: 1,
    currentStepIndex: 0,
    attempt: 0,
    maxAttempts: attemptLimit,
    createdAt: at,
    updatedAt: at,
    startedAt: null,
    completedAt: null,
    ownerApproval: null,
    stepResults: freeze([]),
  });
}

/**
 * Pure owner-scoped Flow state transition. Persistence must enforce the returned
 * revision with compare-and-swap; this function never executes a step or side effect.
 */
export function transitionFlowRun({ definition, run, ownerId, expectedRevision, event, now, decision = null, result = null } = {}) {
  const flow = validateFlowDefinition(definition);
  if (!run || typeof run !== "object" || Array.isArray(run)) throw new TypeError("Flow run is required.");
  if (run.flowId !== flow.flowId || run.ownerId !== flow.ownerId || ownerId !== flow.ownerId) {
    throw new Error("Flow run owner or definition mismatch.");
  }
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1 || run.revision !== expectedRevision) {
    return freeze({ status: "conflict", run });
  }
  const at = time(now, "now");
  if (at < run.updatedAt) throw new RangeError("Flow timestamps cannot move backwards.");
  if (TERMINAL_STATES.has(run.state)) throw new Error("Terminal Flow runs cannot transition.");
  let next = { ...run, revision: run.revision + 1, updatedAt: at };
  const currentStep = flow.steps[run.currentStepIndex];

  if (event === "start") {
    if (run.state !== "queued" || run.attempt >= run.maxAttempts) throw new Error("Only eligible queued runs can start.");
    next.state = "running";
    next.attempt = run.attempt + 1;
    next.startedAt = run.startedAt ?? at;
  } else if (event === "request-approval") {
    if (run.state !== "running" || !currentStep || !currentStep.requiresOwnerApproval) {
      throw new Error("This Flow step does not require an owner approval transition.");
    }
    next.state = "awaiting-owner-approval";
  } else if (event === "approve" || event === "reject") {
    if (run.state !== "awaiting-owner-approval" || !decision || decision.approverId !== ownerId) {
      throw new Error("A verified owner decision is required.");
    }
    const evidenceRef = evidence(decision.evidenceRef);
    next.ownerApproval = freeze({ approved: event === "approve", approverId: ownerId, evidenceRef, decidedAt: at, stepId: currentStep.stepId });
    next.state = event === "approve" ? "running" : "blocked";
    if (event === "reject") next.completedAt = at;
  } else if (event === "step-complete") {
    if (run.state !== "running" || !currentStep) throw new Error("There is no active Flow step to complete.");
    if (currentStep.requiresOwnerApproval && run.ownerApproval?.approved !== true) {
      throw new Error("This Flow step requires owner approval before completion.");
    }
    const boundedResult = result === null ? {} : result;
    exactKeys(boundedResult, ["status", "evidenceRef", "summary"], "Step result");
    if (boundedResult.status !== "verified") throw new Error("A step can complete only with verified evidence.");
    const stepResult = freeze({
      stepId: currentStep.stepId,
      status: "verified",
      summary: text(boundedResult.summary, "result.summary", 240),
      evidenceRef: evidence(boundedResult.evidenceRef),
      completedAt: at,
    });
    next.stepResults = freeze([...run.stepResults, stepResult]);
    next.ownerApproval = null;
    if (run.currentStepIndex + 1 >= flow.steps.length) {
      next.state = "succeeded";
      next.completedAt = at;
    } else {
      next.currentStepIndex = run.currentStepIndex + 1;
    }
  } else if (event === "fail") {
    if (run.state !== "running") throw new Error("Only running Flow steps can fail.");
    next.state = "failed";
    next.completedAt = at;
  } else if (event === "retry") {
    if (run.state !== "failed" || run.attempt >= run.maxAttempts) throw new Error("Flow retry budget is exhausted or state is invalid.");
    next.state = "queued";
    next.completedAt = null;
    next.ownerApproval = null;
    next.currentStepIndex = 0;
    next.stepResults = freeze([]);
  } else if (event === "cancel") {
    next.state = "cancelled";
    next.completedAt = at;
  } else {
    throw new Error("Flow transition event is not registered.");
  }
  return freeze({ status: "updated", run: freeze(next) });
}

export const AAHANA_FLOW_STEP_TYPES = freeze([...STEP_TYPES]);
