const MAX_NOTE_LENGTH = 2000;
const WORKFLOW_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUBMISSION_KEYS = new Set(["workflowId", "decision", "note"]);
const INVALID = Object.freeze({ ok: false, error: "Only review requests can be submitted from this workspace." });

function readSubmissionData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const keys = Reflect.ownKeys(input);
  if (keys.some((key) => typeof key !== "string" || !SUBMISSION_KEYS.has(key))) return null;
  const data = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.get || descriptor.set || !descriptor.enumerable) return null;
    data[key] = descriptor.value;
  }
  return data;
}

export function validateFlowApprovalSubmission(input) {
  try {
    const data = readSubmissionData(input);
    if (!data) return { ...INVALID };
    const { workflowId, decision, note = "" } = data;
    if (typeof workflowId !== "string" || !WORKFLOW_UUID.test(workflowId.trim()) ||
        decision !== "submitted" || typeof note !== "string" ||
        note.length > MAX_NOTE_LENGTH) {
      return { ...INVALID };
    }
    return { ok: true, value: { workflowId: workflowId.trim(), note } };
  } catch {
    return { ...INVALID };
  }
}
