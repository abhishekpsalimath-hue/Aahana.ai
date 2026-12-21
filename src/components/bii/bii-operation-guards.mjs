export function canStartBiiVoiceInput({ busy = false, buildBusy = false, imageGenerating = false, imageUpscaling = false, videoGenerating = false } = {}) {
  return !busy && !buildBusy && !imageGenerating && !imageUpscaling && !videoGenerating;
}

export function canSubmitBiiRequest({ busy = false, buildBusy = false, imageGenerating = false, videoGenerating = false, imageUpscaling = false, voiceActive = false } = {}) {
  return !busy && !buildBusy && !imageGenerating && !videoGenerating && !imageUpscaling && !voiceActive;
}

export function canStartBiiMediaOperation({
  busy = false,
  buildBusy = false,
  imageGenerating = false,
  imageUpscaling = false,
  videoGenerating = false,
  voiceActive = false,
} = {}) {
  return !busy && !buildBusy && !imageGenerating && !imageUpscaling && !videoGenerating && !voiceActive;
}

export function canStartBiiBuildOperation({ busy = false, buildBusy = false, imageGenerating = false, imageUpscaling = false, videoGenerating = false, voiceActive = false } = {}) {
  return !busy && !buildBusy && !imageGenerating && !imageUpscaling && !videoGenerating && !voiceActive;
}

/** Ref-backed gate that closes the same-tick gap before React state rerenders. */
export function tryAcquireBiiOperation(gate, owner) {
  if (!gate || typeof owner !== "string" || !owner || gate.current) return false;
  gate.current = owner;
  return true;
}

export function releaseBiiOperation(gate, owner) {
  if (!gate || gate.current !== owner) return false;
  gate.current = null;
  return true;
}

const BII_AGENT_SPECIALISTS = new Set(["general", "research", "browser", "coding", "creative", "data"]);
const BII_AGENT_CAPABILITIES = new Set([
  "reason", "web_research", "browser_read", "file_read", "data_analysis",
  "code_edit", "image_create", "video_create", "external_message",
  "publish", "purchase", "delete", "account_change",
]);
const BII_AGENT_RISKS = new Set([
  "read_only", "reversible_write", "external_side_effect", "destructive", "sensitive_data",
]);
const BII_AGENT_APPROVAL_CAPABILITIES = new Set([
  "external_message", "publish", "purchase", "delete", "account_change",
]);
const BII_AGENT_APPROVAL_RISKS = new Set([
  "external_side_effect", "destructive", "sensitive_data",
]);

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isBoundedText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;

/**
 * Validate an untrusted model-produced plan before it can enter the task queue.
 * This only validates planning data; it does not authorise or execute tools.
 */
export function validateBiiAgentPlan(input) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["Plan must be an object."], plan: null };
  const planKeys = Object.keys(input);
  if (planKeys.some((key) => !["goal", "summary", "steps"].includes(key))) {
    errors.push("Plan contains unsupported fields.");
  }
  if (!isBoundedText(input.goal, 1000)) errors.push("Goal must be 1–1000 characters.");
  if (!isBoundedText(input.summary, 1200)) errors.push("Summary must be 1–1200 characters.");
  if (!Array.isArray(input.steps) || input.steps.length < 1 || input.steps.length > 12) {
    errors.push("Plan must contain between 1 and 12 steps.");
    return { ok: false, errors, plan: null };
  }

  const ids = new Set();
  const normalizedSteps = [];
  for (let index = 0; index < input.steps.length; index += 1) {
    const step = input.steps[index];
    if (!isRecord(step)) {
      errors.push(`Step ${index + 1} must be an object.`);
      continue;
    }
    const allowedKeys = ["id", "specialist", "capability", "title", "instruction", "successCriteria", "risk", "dependsOn"];
    if (Object.keys(step).some((key) => !allowedKeys.includes(key))) {
      errors.push(`Step ${index + 1} contains unsupported fields.`);
    }
    if (typeof step.id !== "string" || !/^step_[a-z0-9_-]{1,40}$/.test(step.id)) {
      errors.push(`Step ${index + 1} has an invalid ID.`);
    } else if (ids.has(step.id)) {
      errors.push(`Duplicate step ID: ${step.id}.`);
    } else {
      ids.add(step.id);
    }
    if (!BII_AGENT_SPECIALISTS.has(step.specialist)) errors.push(`Step ${index + 1} has an unsupported specialist.`);
    if (!BII_AGENT_CAPABILITIES.has(step.capability)) errors.push(`Step ${index + 1} has an unsupported capability.`);
    if (!isBoundedText(step.title, 120)) errors.push(`Step ${index + 1} title must be 1–120 characters.`);
    if (!isBoundedText(step.instruction, 1600)) errors.push(`Step ${index + 1} instruction must be 1–1600 characters.`);
    if (!BII_AGENT_RISKS.has(step.risk)) errors.push(`Step ${index + 1} has an unsupported risk level.`);
    if (!Array.isArray(step.successCriteria) || step.successCriteria.length < 1 || step.successCriteria.length > 5 ||
        step.successCriteria.some((item) => !isBoundedText(item, 240))) {
      errors.push(`Step ${index + 1} must have 1–5 bounded success criteria.`);
    }
    const dependsOn = step.dependsOn === undefined ? [] : step.dependsOn;
    if (!Array.isArray(dependsOn) || dependsOn.length > 12 ||
        dependsOn.some((dependency) => typeof dependency !== "string" || dependency === step.id)) {
      errors.push(`Step ${index + 1} has invalid dependencies.`);
    }
    const approvalRequired = BII_AGENT_APPROVAL_CAPABILITIES.has(step.capability) ||
      BII_AGENT_APPROVAL_RISKS.has(step.risk);
    if (BII_AGENT_APPROVAL_CAPABILITIES.has(step.capability) && step.risk === "read_only") {
      errors.push(`Step ${index + 1} marks a consequential capability as read-only.`);
    }
    normalizedSteps.push({
      id: step.id,
      specialist: step.specialist,
      capability: step.capability,
      title: typeof step.title === "string" ? step.title.trim() : "",
      instruction: typeof step.instruction === "string" ? step.instruction.trim() : "",
      successCriteria: Array.isArray(step.successCriteria) ? step.successCriteria.map((item) => typeof item === "string" ? item.trim() : "") : [],
      risk: step.risk,
      dependsOn: Array.isArray(dependsOn) ? [...dependsOn] : [],
      approvalRequired,
    });
  }

  for (const step of normalizedSteps) {
    for (const dependency of step.dependsOn) {
      if (!ids.has(dependency)) errors.push(`Step ${step.id} depends on unknown step ${dependency}.`);
    }
  }

  // Reject dependency cycles before a scheduler can deadlock or loop.
  const byId = new Map(normalizedSteps.map((step) => [step.id, step]));
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) return false;
    if (visited.has(id)) return true;
    visiting.add(id);
    const step = byId.get(id);
    for (const dependency of step?.dependsOn || []) {
      if (byId.has(dependency) && !visit(dependency)) return false;
    }
    visiting.delete(id);
    visited.add(id);
    return true;
  }
  for (const id of byId.keys()) {
    if (!visit(id)) {
      errors.push("Plan dependencies contain a cycle.");
      break;
    }
  }

  if (errors.length) return { ok: false, errors, plan: null };
  return {
    ok: true,
    errors: [],
    plan: {
      goal: input.goal.trim(),
      summary: input.summary.trim(),
      steps: normalizedSteps,
    },
  };
}

/** Approval is derived from trusted policy, never from a model-supplied boolean. */
export function isBiiAgentStepApprovalRequired(step) {
  if (!isRecord(step) || !BII_AGENT_CAPABILITIES.has(step.capability) || !BII_AGENT_RISKS.has(step.risk)) return true;
  return BII_AGENT_APPROVAL_CAPABILITIES.has(step.capability) ||
    BII_AGENT_APPROVAL_RISKS.has(step.risk);
}
