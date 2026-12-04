const TASKS = Object.freeze([
  {
    workstream: "core-assistant",
    id: "core-multilingual-regression",
    title: "Build multilingual response regression coverage",
    description: "Add representative Kannada, English and mixed-language prompts; verify language preservation and answer clarity.",
    priority: 95,
    actionScope: "draft-change"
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
    workstream: "core-assistant",
    id: "core-document-intelligence",
    title: "Improve document intelligence extraction quality",
    description: "Expand bounded PDF, DOCX, XLSX, CSV, Markdown and text extraction fixtures.",
    priority: 93,
    actionScope: "draft-change"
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
    workstream: "graphicx",
    id: "graphicx-design-system",
    title: "Build Graphicx design token foundation",
    description: "Define reusable typography, spacing, color and layout tokens for creative surfaces.",
    priority: 76,
    actionScope: "draft-change"
  },
  {
    workstream: "graphicx",
    id: "graphicx-export-validation",
    title: "Add Graphicx export validation",
    description: "Test supported output dimensions, file types, size limits and metadata handling.",
    priority: 75,
    actionScope: "draft-change"
  },
  {
    workstream: "learning-videos",
    id: "learning-video-storyboard",
    title: "Build learning-video storyboard planner",
    description: "Validate lesson objectives, scene sequencing, narration beats and age-appropriate pacing.",
    priority: 74,
    actionScope: "draft-change"
  },
  {
    workstream: "learning-videos",
    id: "learning-video-render",
    title: "Add learning-video render job contract",
    description: "Define provider-neutral job states, bounded inputs and recoverable render failures.",
    priority: 73,
    actionScope: "draft-change"
  },
  {
    workstream: "games",
    id: "games-session-state",
    title: "Build Games session-state foundation",
    description: "Define deterministic session lifecycle, progress persistence and safe resume behavior.",
    priority: 72,
    actionScope: "draft-change"
  },
  {
    workstream: "games",
    id: "games-accessibility",
    title: "Add Games accessibility and performance checks",
    description: "Cover keyboard access, readable contrast, reduced motion and interaction responsiveness.",
    priority: 71,
    actionScope: "draft-change"
  }
]);

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      new Date(value + "T00:00:00.000Z").toISOString().slice(0, 10) !== value) {
    throw new TypeError("A canonical YYYY-MM-DD date is required.");
  }
  return value;
}

/** Return the versioned 25-item starter backlog as bounded scheduling signals. */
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
    createdAt: now + index,
  })));
}

export const AAHANA_DAILY_AUTONOMOUS_BACKLOG_SIZE = TASKS.length;
