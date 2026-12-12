const TASKS = Object.freeze([
  {
    workstream: "multilingual-voice",
    id: "core-multilingual-regression",
    title: "Audit multilingual response and script regression",
    description: "Read-only evaluation of Kannada, Hindi, Urdu and English code-switching without changing Student Mode.",
    priority: 95,
    actionScope: "read-only"
  },
  {
    workstream: "core-assistant",
    id: "core-context-boundaries",
    title: "Harden conversation context boundaries",
    description: "Test long-history truncation, current-turn precedence and cross-conversation isolation.",
    priority: 94,
    actionScope: "draft-change"
  },
  {
    workstream: "files-documents",
    id: "core-document-intelligence",
    title: "Audit owner-scoped document extraction quality",
    description: "Read-only audit of PDF and document extraction limits, ownership checks and malformed-file handling.",
    priority: 93,
    actionScope: "read-only"
  },
  {
    workstream: "core-assistant",
    id: "core-research-evidence",
    title: "Strengthen research evidence handling",
    description: "Verify research intent routing, source traceability and uncertainty wording.",
    priority: 92,
    actionScope: "draft-change"
  },
  {
    workstream: "core-assistant",
    id: "core-stream-recovery",
    title: "Improve streaming failure recovery",
    description: "Cover provider timeouts, interrupted streams, partial output and persisted assistant replies.",
    priority: 91,
    actionScope: "draft-change"
  },
  {
    workstream: "creative-intelligence",
    id: "creative-image-quality",
    title: "Expand image-generation quality evaluation",
    description: "Add reference-based composition, subject consistency and prompt-adherence scoring cases.",
    priority: 90,
    actionScope: "draft-change"
  },
  {
    workstream: "creative-intelligence",
    id: "creative-image-edit",
    title: "Improve image-edit request validation",
    description: "Test bounded edit inputs, MIME verification, pixel limits and clear failure responses.",
    priority: 89,
    actionScope: "draft-change"
  },
  {
    workstream: "creative-intelligence",
    id: "creative-video-continuity",
    title: "Strengthen video continuity preflight",
    description: "Test storyboard consistency, scene transitions and render-plan validation.",
    priority: 88,
    actionScope: "draft-change"
  },
  {
    workstream: "creative-intelligence",
    id: "creative-job-lifecycle",
    title: "Harden creative job lifecycle tracking",
    description: "Cover queued, running, failed, cancelled and completed video-job transitions.",
    priority: 87,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-worker-auth",
    title: "Implement authenticated worker entrypoint",
    description: "Add server-only worker authentication, owner scoping and disabled-by-default activation.",
    priority: 86,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-db-integration",
    title: "Add disposable-database orchestration integration tests",
    description: "Verify owner isolation, idempotency, concurrent claims, stale leases, recovery and CAS.",
    priority: 85,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-task-execution",
    title: "Add bounded task handler registry",
    description: "Dispatch only registered action identifiers with path, time and output limits.",
    priority: 84,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-daily-report",
    title: "Connect evidence-backed daily progress reporting",
    description: "Report completed, blocked, proposed and verified work from persisted task evidence.",
    priority: 83,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-state-machine",
    title: "Build Flow workflow state machine",
    description: "Define validated workflow states, transitions and owner-scoped execution records.",
    priority: 82,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-retry-policy",
    title: "Add Flow retry and recovery policy",
    description: "Bound retries, prevent duplicate actions and expose actionable failure reasons.",
    priority: 81,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-observability",
    title: "Add Flow execution trace",
    description: "Record bounded step evidence and timestamps without storing sensitive payloads.",
    priority: 80,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-secret-boundary",
    title: "Add secret-boundary regression checks",
    description: "Detect accidental credential exposure in responses, logs and task evidence.",
    priority: 79,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-request-limits",
    title: "Harden API request and abuse limits",
    description: "Audit bounded bodies, rate limits, origin checks and safe error responses.",
    priority: 78,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-permission-tests",
    title: "Expand authorization regression matrix",
    description: "Test owner isolation, protected routes, role boundaries and fail-closed behavior.",
    priority: 77,
    actionScope: "draft-change"
  },
  {
    workstream: "assistance-experience",
    id: "graphicx-design-system",
    title: "Audit Assistance design-system consistency",
    description: "Read-only audit of navigation, spacing, typography and responsive component consistency in Assistance.",
    priority: 76,
    actionScope: "read-only"
  },
  {
    workstream: "files-documents",
    id: "graphicx-export-validation",
    title: "Audit document and media export validation",
    description: "Read-only audit of supported formats, size ceilings and safe download responses.",
    priority: 75,
    actionScope: "read-only"
  },
  {
    workstream: "creative-intelligence",
    id: "learning-video-storyboard",
    title: "Audit creative video storyboard fidelity",
    description: "Read-only audit of storyboard-to-brief fidelity and scene continuity outside Student Mode.",
    priority: 74,
    actionScope: "read-only"
  },
  {
    workstream: "creative-intelligence",
    id: "learning-video-render",
    title: "Audit creative video render-job contracts",
    description: "Read-only audit of render-job validation, cancellation and artifact completion states outside Student Mode.",
    priority: 73,
    actionScope: "read-only"
  },
  {
    workstream: "universe",
    id: "games-session-state",
    title: "Audit Universe scene-state restoration",
    description: "Read-only audit of Universe scene state, visibility restoration and context-loss recovery.",
    priority: 72,
    actionScope: "read-only"
  },
  {
    workstream: "universe",
    id: "games-accessibility",
    title: "Audit Universe accessibility and frame policy",
    description: "Read-only audit of reduced-motion policy, keyboard access and low-power rendering behavior.",
    priority: 71,
    actionScope: "read-only"
  },
  {
    workstream: "core-assistant",
    id: "core-sse-disconnect-idempotency",
    title: "Test stream disconnect and exactly-once persistence",
    description: "Exercise client aborts, upstream disconnects and terminal-frame idempotency without paid providers.",
    priority: 70,
    actionScope: "draft-change"
  },
  {
    workstream: "core-assistant",
    id: "core-retry-terminal-frame",
    title: "Harden partial stream retry and terminal states",
    description: "Prevent duplicate assistant messages across partial failures, retries and repeated terminal SSE events.",
    priority: 69,
    actionScope: "draft-change"
  },
  {
    workstream: "sign-in-account",
    id: "core-auth-recovery-safety",
    title: "Audit sign-in and account recovery safeguards",
    description: "Read-only review of callback destinations, recovery responses, expiry and resend protections.",
    priority: 68,
    actionScope: "read-only"
  },
  {
    workstream: "multilingual-voice",
    id: "core-language-coverage",
    title: "Audit language and script preservation",
    description: "Read-only evaluation of requested language, transliteration and mixed-script response fidelity.",
    priority: 67,
    actionScope: "read-only"
  },
  {
    workstream: "files-documents",
    id: "creative-video-artifact-integrity",
    title: "Audit persisted video artifact integrity",
    description: "Read-only verification of container metadata, duration, size bounds and private artifact ownership.",
    priority: 66,
    actionScope: "read-only"
  },
  {
    workstream: "creative-intelligence",
    id: "creative-video-provider-readiness",
    title: "Strengthen video provider readiness diagnostics",
    description: "Separate disabled feature gates, missing credentials, entitlement gaps and provider failures without exposing secrets.",
    priority: 65,
    actionScope: "draft-change"
  },
  {
    workstream: "creative-intelligence",
    id: "creative-image-reference-evaluation",
    title: "Add offline image reference fidelity evaluation",
    description: "Measure subject identity, composition, prompt adherence and asset metadata using deterministic fixtures only.",
    priority: 64,
    actionScope: "draft-change"
  },
  {
    workstream: "files-documents",
    id: "creative-export-asset-integrity",
    title: "Audit generated asset export integrity",
    description: "Read-only review of exported file type, size, metadata and corrupt-output rejection.",
    priority: 63,
    actionScope: "read-only"
  },
  {
    workstream: "multilingual-voice",
    id: "creative-voice-cancellation",
    title: "Audit voice interruption and cancellation",
    description: "Read-only regression audit of stop, restart, stale callbacks and accessible playback states.",
    priority: 62,
    actionScope: "read-only"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-50-task-batch",
    title: "Prepare the 50-task autonomous backlog",
    description: "Generate exactly 50 stable, evidence-backed task proposals with dependency and idempotency checks.",
    priority: 61,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-owner-approval-workflow",
    title: "Harden owner approval for draft changes",
    description: "Require owner identity, expected revision and evidence reference before a draft task can advance.",
    priority: 60,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-sandbox-path-boundary",
    title: "Enforce isolated worker path boundaries",
    description: "Test path allowlists, protected paths, traversal rejection, time bounds and cancellation.",
    priority: 59,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-atomic-lease-recovery",
    title: "Verify atomic worker lease recovery",
    description: "Test owner-scoped claims, lease renewal, stale recovery, compare-and-swap and immutable audit events.",
    priority: 58,
    actionScope: "draft-change"
  },
  {
    workstream: "autonomous-agent",
    id: "agent-scheduled-trigger-readiness",
    title: "Complete scheduled worker trigger readiness",
    description: "Define an authenticated owner-bound trigger contract and fail closed when secrets or flags are absent.",
    priority: 57,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-integration-scope-consent",
    title: "Build Flow integration scope and consent checks",
    description: "Validate provider allowlists, tenant-bound consent, vault references, scope checks and revocation.",
    priority: 56,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-reviewer-boundary",
    title: "Enforce independent Flow reviewer decisions",
    description: "Separate editor requests from reviewer decisions and reject owner self-approval or forged reviewer identity.",
    priority: 55,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-run-retry-cancel",
    title: "Add Flow run retry and cancellation guards",
    description: "Test bounded retries, duplicate suppression, cancellation and revision-safe step transitions in dry-run mode.",
    priority: 54,
    actionScope: "draft-change"
  },
  {
    workstream: "flow",
    id: "flow-tenant-isolation",
    title: "Verify Flow owner and tenant isolation",
    description: "Test cross-owner reads, writes, forged workspace IDs and fail-closed server-side actor resolution.",
    priority: 53,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-actor-tenant-boundary",
    title: "Verify Shield actor and tenant boundaries",
    description: "Test owner-only assessment access, reviewer grants, cross-tenant denial and revoked reviewer rejection.",
    priority: 52,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-evidence-freshness",
    title: "Add Shield evidence freshness checks",
    description: "Track evidence source, scope, timestamp and reviewer; expose missing and stale evidence as gaps.",
    priority: 51,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-event-deduplication",
    title: "Harden Shield event deduplication",
    description: "Test immutable tenant-scoped event writes, duplicate suppression and bounded event history.",
    priority: 50,
    actionScope: "draft-change"
  },
  {
    workstream: "shield",
    id: "shield-reviewer-lifecycle",
    title: "Test Shield reviewer grant lifecycle",
    description: "Cover grant, expiry, revoke, no self-verification and immutable independent verification records.",
    priority: 49,
    actionScope: "draft-change"
  },
  {
    workstream: "assistance-experience",
    id: "graphicx-accessibility-export",
    title: "Audit Assistance accessibility and export flows",
    description: "Read-only keyboard, focus, contrast and reduced-motion audit of Assistance surfaces; do not modify Student Mode.",
    priority: 48,
    actionScope: "read-only"
  },
  {
    workstream: "multilingual-voice",
    id: "learning-video-transcript-accessibility",
    title: "Audit transcript language and accessibility",
    description: "Read-only audit of transcript language, captions and screen-reader accessibility outside Student Mode.",
    priority: 47,
    actionScope: "read-only"
  },
  {
    workstream: "universe",
    id: "games-offline-progress-recovery",
    title: "Audit Universe scene recovery and persistence",
    description: "Read-only audit of safe scene-state recovery after reload, offline transitions and interrupted rendering.",
    priority: 46,
    actionScope: "read-only"
  },
]);

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      new Date(value + "T00:00:00.000Z").toISOString().slice(0, 10) !== value) {
    throw new TypeError("A canonical YYYY-MM-DD date is required.");
  }
  return value;
}

/** Return the versioned 50-item starter backlog as bounded scheduling signals. */
export function getDailyAutonomousBacklogSignals({ date, now = Date.now() } = {}) {
  const day = validDate(date);
  if (!Number.isFinite(now) || now < 0) throw new RangeError("now must be a non-negative timestamp.");
  return Object.freeze(TASKS.map((task, index) => Object.freeze({
    id: day + ":" + task.id,
    idempotencyKey: "daily:" + day + ":" + task.id,
    workstream: task.workstream,
    title: task.title,
    description: task.description,
    actionScope: task.actionScope,
    source: "backlog",
    priority: task.priority,
    createdAt: now,
  })));
}

export const AAHANA_DAILY_AUTONOMOUS_BACKLOG_SIZE = TASKS.length;
