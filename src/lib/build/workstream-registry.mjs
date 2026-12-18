/**
 * Aahana's eleven founder-approved programme workstreams and their fixed 500-task allocation.
 *
 * Registry membership is not execution authority. Newly separated product
 * areas remain read-only until their own path, handler and approval gates pass.
 * Student Mode remains protected and read-only.
 */
const entries = [
  { id: "core-assistant", label: "Core Assistant", taskAllocation: 44, allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/app/api/chat/", "src/lib/chat/", "src/app/assistant-workspace.jsx"] },
  { id: "files-documents", label: "Files and Documents", taskAllocation: 44, allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
  { id: "creative-intelligence", label: "Creative Intelligence", taskAllocation: 44, allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/creative/", "src/app/api/images/", "src/app/api/videos/"] },
  { id: "multilingual-voice", label: "Multilingual and Voice", taskAllocation: 44, allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
  { id: "autonomous-agent", label: "Aahana Self-Build", taskAllocation: 44, allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/build/"] },
  { id: "assistance-experience", label: "Assistance Experience", taskAllocation: 44, allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
  { id: "universe", label: "Universe", taskAllocation: 44, allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
  { id: "sign-in-account", label: "Sign-in and Account", taskAllocation: 44, allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
  { id: "flow", label: "Aahana Flow", taskAllocation: 44, allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/flow/", "src/app/api/flow/"] },
  { id: "shield", label: "Aahana Shield", taskAllocation: 44, allowedActionScopes: ["read-only", "draft-change"], writablePathPrefixes: ["src/lib/shield/", "src/app/api/shield/"] },
  { id: "student-mode", label: "Student Mode", taskAllocation: 60, allowedActionScopes: ["read-only"], writablePathPrefixes: [] },
];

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
