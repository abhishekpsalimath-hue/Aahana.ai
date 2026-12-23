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

function readOwnDataRecord(value) {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const values = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) return null;
      values[key] = descriptor.value;
    }
    return values;
  } catch {
    return null;
  }
}

function readDenseArray(value, maxLength = 12) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
        !Number.isSafeInteger(maxLength) || maxLength < 0) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (!Number.isSafeInteger(length) || length < 0 || length > maxLength) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) return null;
    const entries = [];
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) return null;
      entries[Number(key)] = descriptor.value;
    }
    if (entries.length !== length || entries.some((_, index) => !Object.hasOwn(entries, index))) return null;
    return entries;
  } catch {
    return null;
  }
}

const isBoundedText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;

/**
 * Validate an untrusted model-produced plan before it can enter the task queue.
 * This only validates planning data; it does not authorise or execute tools.
 */
function validateBiiAgentPlanUnchecked(input) {
  const errors = [];
  const planData = readOwnDataRecord(input);
  if (!planData) return { ok: false, errors: ["Plan must be an object."], plan: null };
  if (Object.keys(planData).some((key) => !["goal", "summary", "steps"].includes(key))) {
    errors.push("Plan contains unsupported fields.");
  }
  if (!isBoundedText(planData.goal, 1000)) errors.push("Goal must be 1–1000 characters.");
  if (!isBoundedText(planData.summary, 1200)) errors.push("Summary must be 1–1200 characters.");

  const steps = readDenseArray(planData.steps);
  if (!steps || steps.length < 1 || steps.length > 12) {
    errors.push("Plan must contain between 1 and 12 steps.");
    return { ok: false, errors, plan: null };
  }

  const ids = new Set();
  const normalizedSteps = [];
  for (let index = 0; index < steps.length; index += 1) {
    const step = readOwnDataRecord(steps[index]);
    if (!step) {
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

    const successCriteria = readDenseArray(step.successCriteria, 5);
    if (!successCriteria || successCriteria.length < 1 || successCriteria.length > 5 ||
        successCriteria.some((item) => !isBoundedText(item, 240))) {
      errors.push(`Step ${index + 1} must have 1–5 bounded success criteria.`);
    }
    const dependsOn = step.dependsOn === undefined ? [] : readDenseArray(step.dependsOn);
    if (!dependsOn || dependsOn.length > 12 ||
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
      successCriteria: successCriteria ? successCriteria.map((item) => typeof item === "string" ? item.trim() : "") : [],
      risk: step.risk,
      dependsOn: dependsOn ? [...dependsOn] : [],
      approvalRequired,
    });
  }

  for (const step of normalizedSteps) {
    for (const dependency of step.dependsOn) {
      if (!ids.has(dependency)) errors.push(`Step ${step.id} depends on unknown step ${dependency}.`);
    }
  }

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
    plan: { goal: planData.goal.trim(), summary: planData.summary.trim(), steps: normalizedSteps },
  };
}

/**
 * Treat all plan input as hostile data. Proxy traps can change behavior between
 * reflection operations, so contain every inspection failure at this boundary.
 */
export function validateBiiAgentPlan(input) {
  try {
    return validateBiiAgentPlanUnchecked(input);
  } catch {
    return { ok: false, errors: ["Plan could not be safely inspected."], plan: null };
  }
}

/** Approval is derived from trusted policy, never from a model-supplied boolean. */
export function isBiiAgentStepApprovalRequired(step) {
  const data = readOwnDataRecord(step);
  if (!data || !BII_AGENT_CAPABILITIES.has(data.capability) || !BII_AGENT_RISKS.has(data.risk)) return true;
  return BII_AGENT_APPROVAL_CAPABILITIES.has(data.capability) ||
    BII_AGENT_APPROVAL_RISKS.has(data.risk);
}
