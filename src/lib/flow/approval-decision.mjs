const MAX_NOTE_LENGTH = 2000;

export function validateFlowApprovalSubmission(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Only review requests can be submitted from this workspace." };
  }
  const { workflowId, decision, note = "" } = input;
  if (typeof workflowId !== "string" || workflowId.trim().length === 0 ||
      decision !== "submitted" || typeof note !== "string" ||
      note.length > MAX_NOTE_LENGTH) {
    return { ok: false, error: "Only review requests can be submitted from this workspace." };
  }
  return { ok: true, value: { workflowId: workflowId.trim(), note } };
}
