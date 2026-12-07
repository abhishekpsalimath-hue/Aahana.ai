import { validateWorkflow } from "./workflow-model.mjs";
import { suggestWorkflowTemplate } from "./workflow-planner.mjs";

const DRAFTS = Object.freeze({
  enquiries: {
    name: "New enquiry follow-up",
    steps: [
      { id: "trigger", type: "trigger", label: "New enquiry received", explanation: "Start when a new enquiry is entered into an approved source." },
      { id: "assign-owner", type: "action", operation: "assign_owner", label: "Assign an owner", explanation: "Prepare an ownership assignment; no person is actually notified or changed in this prototype." },
      { id: "prepare-follow-up", type: "action", operation: "prepare_draft", label: "Prepare a follow-up draft", explanation: "Prepare text for a person to review. Sending is not available." },
      { id: "approval", type: "approval", label: "Human review before any follow-up", explanation: "A person must review and approve before any future external action." },
    ],
  },
  invoice: {
    name: "Invoice review",
    steps: [
      { id: "trigger", type: "trigger", label: "Invoice added for review", explanation: "Start when an invoice is supplied through an approved intake point." },
      { id: "validate-fields", type: "action", operation: "validate_fields", label: "Validate required invoice fields", explanation: "Check whether required fields are present; this prototype does not read or process a real invoice." },
      { id: "collect-sample", type: "action", operation: "collect_sample_data", label: "Prepare a sample review record", explanation: "Represent a sample record only; no file, database or finance system is accessed." },
      { id: "approval", type: "approval", label: "Human review before finance action", explanation: "A person must verify the invoice and approve any future finance action." },
    ],
  },
  daily: {
    name: "Daily business summary",
    steps: [
      { id: "trigger", type: "trigger", label: "Weekday schedule", explanation: "Represent a weekday trigger; no scheduler is activated." },
      { id: "collect-sample", type: "action", operation: "collect_sample_data", label: "Collect approved source data", explanation: "Describe a future data-collection step; no connected source is accessed." },
      { id: "prepare-summary", type: "action", operation: "prepare_summary", label: "Prepare the business summary", explanation: "Prepare a summary from approved inputs in a future connected version; no report is generated from live data." },
      { id: "approval", type: "approval", label: "Review before sharing", explanation: "A person must review and approve before a report can be shared." },
    ],
  },
  inventory: {
    name: "Inventory count & variance review",
    steps: [
      { id: "trigger", type: "trigger", label: "Stock count or variance reported", explanation: "Represent a stock-count or variance event; no warehouse system is connected." },
      { id: "collect-count", type: "action", operation: "collect_sample_data", label: "Collect count evidence", explanation: "Prepare a placeholder for count evidence; no inventory records are read." },
      { id: "validate-variance", type: "action", operation: "validate_fields", label: "Validate stock and bin fields", explanation: "Describe checks for item, bin and quantity fields; no stock adjustment occurs." },
      { id: "assign-auditor", type: "action", operation: "assign_owner", label: "Assign an audit owner", explanation: "Prepare an owner assignment for review; no user is notified." },
      { id: "approval", type: "approval", label: "Human approval before any adjustment", explanation: "A human must verify the count and authorize any future inventory change." },
    ],
  },
  onboarding: {
    name: "New employee onboarding",
    steps: [
      { id: "trigger", type: "trigger", label: "New employee record received", explanation: "Represent a new-hire event; no HR system is connected." },
      { id: "validate-details", type: "action", operation: "validate_fields", label: "Validate required details", explanation: "Describe checks for required onboarding information; no employee data is accessed." },
      { id: "assign-owner", type: "action", operation: "assign_owner", label: "Assign onboarding owner", explanation: "Prepare an owner assignment; no account or task is created." },
      { id: "welcome-draft", type: "action", operation: "prepare_draft", label: "Prepare welcome instructions", explanation: "Prepare a draft for human review; no message is sent." },
      { id: "approval", type: "approval", label: "Human review before sharing", explanation: "A human must approve any future communication." },
    ],
  },
  support: {
    name: "Customer support triage",
    steps: [
      { id: "trigger", type: "trigger", label: "Customer request received", explanation: "Represent an incoming support request; no support inbox is connected." },
      { id: "validate-request", type: "action", operation: "validate_fields", label: "Validate request details", explanation: "Describe checks for request completeness; no customer record is accessed." },
      { id: "assign-support", type: "action", operation: "assign_owner", label: "Assign support owner", explanation: "Prepare a routing decision; no agent is assigned." },
      { id: "response-draft", type: "action", operation: "prepare_draft", label: "Prepare response draft", explanation: "Prepare a response for review; nothing is sent to the customer." },
      { id: "approval", type: "approval", label: "Human approval before sending", explanation: "A human must approve any future customer communication." },
    ],
  },
  content: {
    name: "Content review & approval",
    steps: [
      { id: "trigger", type: "trigger", label: "Content submitted for review", explanation: "Represent a content submission; no social account is connected." },
      { id: "validate-content", type: "action", operation: "validate_fields", label: "Validate required content fields", explanation: "Describe checks for completeness and required metadata; no content is published." },
      { id: "review-notes", type: "action", operation: "prepare_draft", label: "Prepare review notes", explanation: "Prepare notes for a reviewer; no external post is created." },
      { id: "approval", type: "approval", label: "Human approval before publishing", explanation: "A human must approve any future publication." },
    ],
  },
  incident: {
    name: "Incident response coordination",
    steps: [
      { id: "trigger", type: "trigger", label: "Incident or alert reported", explanation: "Represent an incident alert; no monitoring system is connected." },
      { id: "collect-context", type: "action", operation: "collect_sample_data", label: "Collect incident details", explanation: "Prepare a placeholder for incident context; no logs or telemetry are accessed." },
      { id: "assign-response", type: "action", operation: "assign_owner", label: "Assign response owner", explanation: "Prepare an owner assignment; no responder is paged." },
      { id: "summary", type: "action", operation: "prepare_summary", label: "Prepare escalation summary", explanation: "Prepare a summary from approved incident inputs; no alert is sent." },
      { id: "notify", type: "action", operation: "notify_owner", label: "Prepare owner notification", explanation: "Represent a future notification that remains blocked pending approval." },
      { id: "approval", type: "approval", label: "Human approval before escalation", explanation: "A human must review and approve any future escalation." },
    ],
  },
});

export function createWorkflowDraft(request) {
  if (typeof request !== "string" || !request.trim() || request.length > 500) {
    return { ok: false, reason: "Enter a request of 1–500 characters.", workflow: null, explanations: [] };
  }
  const safeRequest = request.replace(/[\\u0000-\\u001f\\u007f]/g, " ").replace(/\\s+/g, " ").trim();
  const suggestion = suggestWorkflowTemplate(safeRequest);
  if (!suggestion.matched) {
    return { ok: false, reason: suggestion.reason, workflow: null, explanations: [] };
  }
  const definition = DRAFTS[suggestion.templateId];
  if (!definition) {
    return { ok: false, reason: "No safe starter is available for this request.", workflow: null, explanations: [] };
  }
  const workflow = {
    id: suggestion.templateId,
    name: definition.name,
    steps: definition.steps.map(({ explanation, ...step }) => ({ ...step })),
  };
  const validation = validateWorkflow(workflow);
  if (!validation.valid) {
    return { ok: false, reason: "The suggested starter did not pass workflow validation.", errors: validation.errors, workflow: null, explanations: [] };
  }
  return {
    ok: true,
    planner: "keyword-assisted-v2",
    requestSummary: safeRequest,
    confidence: suggestion.confidence,
    workflow,
    explanations: definition.steps.map(({ id, label, explanation }, index) => ({
      stepId: id,
      sequence: index + 1,
      label,
      explanation,
    })),
    validation: { valid: true, errors: [] },
    externalSideEffects: false,
    executionEnabled: false,
  };
}
