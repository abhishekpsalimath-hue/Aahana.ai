const MAX_NOTE_LENGTH = 2000;
const INVALID_SUBMISSION = "Only review requests can be submitted from this workspace.";

function readOwnDataFields(input) {
  try {
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) return null;

    const fields = Object.create(null);
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !["workflowId", "decision", "note"].includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        return null;
      }
      fields[key] = descriptor.value;
    }
    return fields;
  } catch {
    // Hostile Proxy traps and reflection failures are invalid input.
    return null;
  }
}

export function validateFlowApprovalSubmission(input) {
  const fields = readOwnDataFields(input);
  if (!fields) return { ok: false, error: INVALID_SUBMISSION };

  const workflowId = fields.workflowId;
  const decision = fields.decision;
  const note = fields.note === undefined ? "" : fields.note;

  if (typeof workflowId !== "string" || workflowId.trim().length === 0 ||
      decision !== "submitted" || typeof note !== "string" ||
      note.length > MAX_NOTE_LENGTH) {
    return { ok: false, error: INVALID_SUBMISSION };
  }
  return { ok: true, value: { workflowId: workflowId.trim(), note } };
}
