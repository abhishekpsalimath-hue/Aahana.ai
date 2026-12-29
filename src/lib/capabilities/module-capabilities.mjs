const MODULES = Object.freeze({
  bii: Object.freeze({ label: "Bii", route: "/agent", requiresVerifiedBackend: true }),
  universe: Object.freeze({ label: "Universe 360°", route: "/universe-lab", requiresVerifiedBackend: true }),
  image: Object.freeze({ label: "Image Generator", route: "/", requiresVerifiedBackend: true }),
  video: Object.freeze({ label: "Video Generator", route: "/", requiresVerifiedBackend: true }),
  student: Object.freeze({ label: "Student Mode", route: "/learn", requiresVerifiedBackend: true }),
  flow: Object.freeze({ label: "Flow", route: "/flow", requiresVerifiedBackend: true }),
  shield: Object.freeze({ label: "Shield", route: "/shield", requiresVerifiedBackend: true }),
  agents: Object.freeze({ label: "Agents", route: "/agent", requiresVerifiedBackend: true }),
});

const STATES = new Set(["ready", "preview", "queued", "disabled", "error"]);

/**
 * Resolve a module capability from explicit server-computed facts.
 * This function intentionally does not read process.env: callers must keep
 * secrets server-side and pass only the resulting booleans to client UI.
 *
 * @param {{ enabled?: boolean, configured?: boolean, verified?: boolean, state?: string, reason?: string }} facts
 */
export function resolveModuleCapability(moduleId, facts = {}) {
  const module = MODULES[moduleId];
  if (!module) throw new TypeError("Unknown Aahana module: " + String(moduleId));
  const enabled = facts.enabled === true;
  const configured = facts.configured === true;
  const verified = facts.verified === true;
  const requestedState = STATES.has(facts.state) ? facts.state : null;

  let state = "queued";
  if (requestedState === "error") state = "error";
  else if (requestedState === "disabled") state = "disabled";
  else if (requestedState === "preview") state = "preview";
  else if (requestedState === "queued") state = "queued";
  else if (!enabled) state = "preview";
  else if (!configured) state = "queued";
  else if (module.requiresVerifiedBackend && !verified) state = "queued";
  else state = "ready";

  const labels = {
    ready: "Ready",
    preview: "Preview",
    queued: "Queued",
    disabled: "Disabled",
    error: "Unavailable",
  };
  return Object.freeze({
    id: moduleId,
    label: module.label,
    route: module.route,
    state,
    statusLabel: labels[state],
    available: state === "ready",
    reason: typeof facts.reason === "string" ? facts.reason.slice(0, 240) : null,
  });
}

/**
 * Return a stable, UI-safe snapshot. The input must contain only explicit
 * capability facts; never pass raw process.env or provider credentials.
 * @param {Record<string, object>} factsByModule
 */
export function getModuleCapabilitySnapshot(factsByModule = {}) {
  return Object.freeze(Object.fromEntries(
    Object.keys(MODULES).map((id) => [id, resolveModuleCapability(id, factsByModule[id] || {})]),
  ));
}

export const AAHANA_MODULE_IDS = Object.freeze(Object.keys(MODULES));
