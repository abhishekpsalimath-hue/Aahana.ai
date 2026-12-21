const MAX_NOTE_LENGTH = 2000;
const WORKFLOW_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateFlowApprovalSubmission(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Only review requests can be submitted from this workspace." };
  }
  const { workflowId, decision, note = "" } = input;
  if (typeof workflowId !== "string" || !WORKFLOW_UUID.test(workflowId.trim()) ||
      decision !== "submitted" || typeof note !== "string" ||
      note.length > MAX_NOTE_LENGTH) {
    return { ok: false, error: "Only review requests can be submitted from this workspace." };
  }
  return { ok: true, value: { workflowId: workflowId.trim(), note } };
}
