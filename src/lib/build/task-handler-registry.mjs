import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";
import { createDailyAutonomousWorkBatch } from "./daily-autonomous-work-batch.mjs";

const MAX_OUTPUT_BYTES = 64 * 1024;
const WRITE_SCOPES = new Set(["draft-change"]);
const freeze = (value) => Object.freeze(value);

function exactObject(value, allowedKeys, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(name + " must be an object.");
  }
  if (Object.keys(value).some((key) => !allowedKeys.includes(key))) {
    throw new TypeError(name + " contains unsupported fields.");
  }
}

function validateDate(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) {
    throw new TypeError("date must use YYYY-MM-DD.");
  }
  const parsed = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new TypeError("date must be a valid calendar date.");
  }
  return value;
}

const handlers = new Map([
  ["agent.daily-backlog.prepare", freeze({
    workstream: "autonomous-agent",
    actionScope: "read-only",
    description: "Prepare the bounded daily backlog; never persist or execute tasks.",
    run: ({ date, now }) => {
      const signals = getDailyAutonomousBacklogSignals({ date: validateDate(date), now });
      const batch = createDailyAutonomousWorkBatch({ signals, now });
      return {
        status: "proposal-ready",
        executionStarted: false,
        persistencePerformed: false,
        ownerApprovalRequired: true,
        batch,
      };
    },
  })],
  ["agent.workstream.inventory", freeze({
    workstream: "autonomous-agent",
    actionScope: "read-only",
    description: "Return the approved autonomous workstream inventory.",
    run: () => ({
      status: "inventory-ready",
      workstreams: AAHANA_WORKSTREAM_REGISTRY
        .filter((entry) => entry.id !== "student-mode")
        .map(({ id, label, allowedActionScopes }) => ({
          id, label, allowedActionScopes: allowedActionScopes.filter((scope) => scope !== "read-only" || id !== "student-mode"),
        })),
      excludedWorkstreams: ["student-mode"],
      executionStarted: false,
    }),
  })],
]);

export const AAHANA_TASK_HANDLER_IDS = freeze([...handlers.keys()]);

/** Return only metadata for a registered handler; unknown IDs fail closed. */
export function getAahanaTaskHandler(handlerId) {
  if (typeof handlerId !== "string") return null;
  const handler = handlers.get(handlerId);
  return handler ? freeze({
    id: handlerId,
    workstream: handler.workstream,
    actionScope: handler.actionScope,
    description: handler.description,
  }) : null;
}

/**
 * Dispatch a registered, side-effect-free handler.
 * No arbitrary code, filesystem paths, provider calls, or task records are accepted.
 */
export function runAahanaTaskHandler({ handlerId, input = {} } = {}) {
  const handler = handlers.get(handlerId);
  if (!handler) throw new Error("Task handler is not registered.");
  if (handler.actionScope !== "read-only" || WRITE_SCOPES.has(handler.actionScope)) {
    throw new Error("Task handler action scope is not permitted for automatic dispatch.");
  }

  if (handlerId === "agent.daily-backlog.prepare") {
    exactObject(input, ["date", "now"], "input");
    if (!Number.isFinite(input.now) || input.now < 0) {
      throw new RangeError("now must be a non-negative timestamp.");
    }
  } else {
    exactObject(input, [], "input");
  }

  const result = handler.run(input);
  const serialized = JSON.stringify(result);
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") > MAX_OUTPUT_BYTES) {
    throw new RangeError("Task handler output exceeded the 64 KB safety limit.");
  }
  return freeze({
    handlerId,
    workstream: handler.workstream,
    actionScope: handler.actionScope,
    result: freeze(result),
    outputBytes: Buffer.byteLength(serialized, "utf8"),
    sideEffectsPerformed: false,
  });
}
