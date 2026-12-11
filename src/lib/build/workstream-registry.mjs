/**
 * Aahana's explicit autonomous workstream registry.
 *
 * Registry membership is not execution authority. Workers must still pass
 * owner, task, path, approval, sandbox and quality-gate checks.
 * Student Mode is health-check/read-only only until separately authorised.
 */
const entries = [
  { id: "core-assistant", label: "Core Assistant", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/app/api/chat/", "src/lib/chat/", "src/app/assistant-workspace.jsx"] },
  { id: "creative-intelligence", label: "Creative Intelligence", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/creative/", "src/app/api/images/", "src/app/api/videos/"] },
  { id: "autonomous-agent", label: "Autonomous Agent", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/build/"] },
  { id: "flow", label: "Flow", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/flow/", "src/app/api/flow/"] },
  { id: "shield", label: "Shield", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/shield/", "src/app/api/shield/"] },
  { id: "student-mode", label: "Student Mode", allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
  { id: "graphicx", label: "Graphicx", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/graphicx/", "src/app/api/graphicx/"] },
  { id: "learning-videos", label: "Learning Videos", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/learning-videos/", "src/app/api/learning-videos/"] },
  { id: "games", label: "Games", allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/games/", "src/app/api/games/"] },
];


/**
 * Versioned bridge from the founder's canonical ten-workstream ledger labels
 * to the legacy worker IDs used by the current queue and SQL claim function.
 * A null runtimeWorkstreamId is deliberately non-claimable until a reviewed
 * path scope and SQL allowlist entry exist. Never infer a mapping by similarity.
 */
export const AAHANA_CANONICAL_WORKSTREAM_MAP = Object.freeze({
  "Core Assistant": Object.freeze({ runtimeWorkstreamId: "core-assistant", claimable: true }),
  "Creative Intelligence": Object.freeze({ runtimeWorkstreamId: "creative-intelligence", claimable: true }),
  "Sign-in and account journeys": Object.freeze({ runtimeWorkstreamId: null, claimable: false }),
  "Files and documents": Object.freeze({ runtimeWorkstreamId: null, claimable: false }),
  "Multilingual and voice": Object.freeze({ runtimeWorkstreamId: null, claimable: false }),
  "Aahana self-build": Object.freeze({ runtimeWorkstreamId: "autonomous-agent", claimable: true }),
  "Assistance experience": Object.freeze({ runtimeWorkstreamId: null, claimable: false }),
  "Universe": Object.freeze({ runtimeWorkstreamId: null, claimable: false }),
  "Aahana Flow": Object.freeze({ runtimeWorkstreamId: "flow", claimable: true }),
  "Aahana Shield": Object.freeze({ runtimeWorkstreamId: "shield", claimable: true }),
});

export function resolveAahanaCanonicalWorkstream(label) {
  if (typeof label !== "string") return null;
  const entry = AAHANA_CANONICAL_WORKSTREAM_MAP[label];
  return entry ? Object.freeze({ label, ...entry }) : null;
}

const freeze = (value) => Object.freeze(value);
export const AAHANA_WORKSTREAM_REGISTRY = freeze(entries.map((entry) => freeze({
  ...entry,
  allowedActionScopes: freeze([...entry.allowedActionScopes]),
  writablePathPrefixes: freeze([...entry.writablePathPrefixes]),
})));
const byId = new Map(AAHANA_WORKSTREAM_REGISTRY.map((entry) => [entry.id, entry]));

export const AAHANA_WORKSTREAM_IDS = freeze(AAHANA_WORKSTREAM_REGISTRY.map((entry) => entry.id));

export function getAahanaWorkstream(workstreamId) {
  return byId.get(workstreamId) || null;
}

export function isAahanaWorkstreamActionAllowed(workstreamId, actionScope) {
  const entry = getAahanaWorkstream(workstreamId);
  return Boolean(entry && entry.allowedActionScopes.includes(actionScope));
}

export function isAahanaWorkstreamPathAllowed(workstreamId, filePath) {
  const entry = getAahanaWorkstream(workstreamId);
  if (!entry || typeof filePath !== "string" || !filePath || filePath.startsWith("/") || filePath.includes("\\") || filePath.split("/").some((part) => !part || part === "." || part === "..")) return false;
  return entry.writablePathPrefixes.some((prefix) =>
    prefix.endsWith("/") ? filePath.startsWith(prefix) : filePath === prefix
  );
}

const AUTONOMOUS_AGENT_PROTECTED_PATHS = new Set([
  "src/lib/build/github-actions-oidc.mjs",
  "src/lib/build/aahana-worker-route-runtime.mjs",
  "src/lib/build/aahana-coding-codegen.mjs",
  "src/lib/build/sandbox-policy.mjs",
  "src/lib/build/workstream-registry.mjs",
  "src/lib/build/daily-autonomous-backlog.mjs",
  "src/lib/build/daily-autonomous-queue.mjs",
  "src/lib/build/daily-autonomous-work-batch.mjs",
  "src/lib/build/supabase-agent-task-adapter.mjs",
  "src/lib/build/multi-workstream-orchestration-repository.mjs",
  "src/lib/build/aahana-worker-engine.mjs",
  "src/lib/build/aahana-coding-worker-engine.mjs",
  "src/lib/build/aahana-coding-worker-engine.test.mjs",
  "src/lib/build/aahana-coding-worker-route.test.mjs",
  "src/lib/build/aahana-coding-codegen.test.mjs",
  "src/lib/build/github-actions-oidc.test.mjs",
  "src/lib/build/workstream-registry.test.mjs",
  "src/app/api/agent/worker/coding/claim/route.js",
  "src/app/api/agent/worker/coding/generate/route.js",
  "src/app/api/agent/worker/coding/finalize/route.js",
  "src/app/api/agent/worker/coding/fail/route.js",
  "src/app/api/agent/tasks/daily-enqueue/route.js",
]);

export function isAahanaAutonomousCodingPathAllowed(workstream, path) {
  if (workstream === "autonomous-agent" && AUTONOMOUS_AGENT_PROTECTED_PATHS.has(path)) {
    return false;
  }
  return isAahanaWorkstreamPathAllowed(workstream, path);
}
