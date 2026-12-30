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
const FACT_KEYS = ["enabled", "configured", "verified", "state", "reason"];

function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  } catch {
    return false;
  }
}

function ownData(record, key) {
  if (!isPlainRecord(record)) return { ok: false, present: false };
  try {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor) return { ok: true, present: false, value: undefined };
    if (!Object.hasOwn(descriptor, "value")) return { ok: false, present: true, value: undefined };
    return { ok: true, present: true, value: descriptor.value };
  } catch {
    return { ok: false, present: false, value: undefined };
  }
}

function readFacts(record) {
  if (!isPlainRecord(record)) return { ok: false, value: Object.create(null) };
  const value = Object.create(null);
  for (const key of FACT_KEYS) {
    const field = ownData(record, key);
    if (!field.ok) return { ok: false, value: Object.create(null) };
    if (field.present) value[key] = field.value;
  }
  return { ok: true, value };
}

/**
 * Resolve a module capability from explicit server-computed own-data facts.
 * This function intentionally does not read process.env: callers must keep
 * secrets server-side and pass only safe facts to client UI.
 *
 * @param {{ enabled?: boolean, configured?: boolean, verified?: boolean, state?: string, reason?: string }} facts
 */
export function resolveModuleCapability(moduleId, facts = {}) {
  const module = MODULES[moduleId];
  if (!module) throw new TypeError("Unknown Aahana module: " + String(moduleId));

  const safeFacts = readFacts(facts);
  const input = safeFacts.value;
  const enabled = safeFacts.ok && input.enabled === true;
  const configured = safeFacts.ok && input.configured === true;
  const verified = safeFacts.ok && input.verified === true;
  const requestedState = safeFacts.ok && STATES.has(input.state) ? input.state : null;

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
    reason: typeof input.reason === "string" ? input.reason.slice(0, 240) : null,
  });
}

/**
 * Return a stable, UI-safe snapshot. The input must contain only explicit
 * capability facts; never pass raw process.env or provider credentials.
 * Accessor-backed, inherited, proxy-failing or non-plain module maps fail closed.
 * @param {Record<string, object>} factsByModule
 */
export function getModuleCapabilitySnapshot(factsByModule = {}) {
  const snapshot = Object.create(null);
  for (const id of Object.keys(MODULES)) {
    const entry = ownData(factsByModule, id);
    const facts = entry.ok && entry.present ? entry.value : Object.create(null);
    snapshot[id] = resolveModuleCapability(id, facts);
  }
  return Object.freeze(snapshot);
}

export const AAHANA_MODULE_IDS = Object.freeze(Object.keys(MODULES));
