import { types as nodeTypes } from "node:util";
import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";
import { createDailyAutonomousWorkBatch } from "./daily-autonomous-work-batch.mjs";

const MAX_OUTPUT_BYTES = 60 * 1024;
const WRITE_SCOPES = new Set(["draft-change"]);
const freeze = (value) => Object.freeze(value);

function deepFreeze(value, seen = new WeakSet()) {
  if (!value || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor && Object.hasOwn(descriptor, "value")) deepFreeze(descriptor.value, seen);
  }
  return Object.freeze(value);
}

function exactObject(value, allowedKeys, name) {
  let isObject;
  let isArray;
  let prototype;
  let keys;
  try {
    isObject = value !== null && typeof value === "object";
    isArray = Array.isArray(value);
    if (isObject && nodeTypes.isProxy(value)) {
      throw new TypeError(name + " must not be a Proxy.");
    }
    if (isObject && !isArray) {
      prototype = Object.getPrototypeOf(value);
      keys = Reflect.ownKeys(value);
    }
  } catch {
    throw new TypeError(name + " could not be safely inspected.");
  }
  if (!isObject || isArray) {
    throw new TypeError(name + " must be an object.");
  }
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(name + " must be a plain data object.");
  }

  // Copy descriptor values once. Never read from the untrusted original again:
  // a Proxy get trap or a mutation between validation and dispatch must not
  // change the values the handler receives.
  const snapshot = Object.create(null);
  for (const key of keys) {
    if (typeof key !== "string" || !allowedKeys.includes(key)) {
      throw new TypeError(name + " contains unsupported fields.");
    }
    let descriptor;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, key);
    } catch {
      throw new TypeError(name + " could not be safely inspected.");
    }
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(name + " must not contain accessors or hidden fields.");
    }
    snapshot[key] = descriptor.value;
  }
  return snapshot;
}

function validateDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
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

/**
 * Verify the complete output envelope before a worker marks a task complete.
 * This validates known handler result shapes rather than trusting a status flag.
 */
export function verifyAahanaTaskHandlerOutput({ handlerId, output } = {}) {
  const handler = handlers.get(handlerId);
  if (!handler || !output || typeof output !== "object" || Array.isArray(output)) return false;
  if (output.handlerId !== handlerId || output.workstream !== handler.workstream ||
      output.actionScope !== "read-only" || output.sideEffectsPerformed !== false ||
      !Number.isSafeInteger(output.outputBytes) || output.outputBytes < 1 ||
      !output.result || typeof output.result !== "object" || Array.isArray(output.result)) return false;
  let serialized;
  try { serialized = JSON.stringify(output.result); } catch { return false; }
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") !== output.outputBytes ||
      output.outputBytes > MAX_OUTPUT_BYTES) return false;

  if (handlerId === "agent.daily-backlog.prepare") {
    const result = output.result;
    return result.status === "proposal-ready" &&
      result.executionStarted === false && result.persistencePerformed === false &&
      result.ownerApprovalRequired === true &&
      result.batch?.proposedToday === 50 && result.batch?.tasks?.length === 50 &&
      result.batch?.executionStarted === false && result.batch?.persistencePerformed === false;
  }
  if (handlerId === "agent.workstream.inventory") {
    return output.result.status === "inventory-ready" &&
      output.result.executionStarted === false &&
      Array.isArray(output.result.workstreams) &&
      output.result.workstreams.length === AAHANA_WORKSTREAM_REGISTRY.filter((entry) => entry.id !== "student-mode").length &&
      !output.result.workstreams.some((entry) => entry.id === "student-mode") &&
      output.result.excludedWorkstreams?.includes("student-mode") === true;
  }
  return false;
}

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

  const safeInput = handlerId === "agent.daily-backlog.prepare"
    ? exactObject(input, ["date", "now"], "input")
    : exactObject(input, [], "input");
  if (handlerId === "agent.daily-backlog.prepare" &&
      (!Number.isFinite(safeInput.now) || safeInput.now < 0)) {
    throw new RangeError("now must be a non-negative timestamp.");
  }

  const result = handler.run(safeInput);
  const serialized = JSON.stringify(result);
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") > MAX_OUTPUT_BYTES) {
    throw new RangeError("Task handler output exceeded the 64 KB safety limit.");
  }
  return freeze({
    handlerId,
    workstream: handler.workstream,
    actionScope: handler.actionScope,
    result: deepFreeze(result),
    outputBytes: Buffer.byteLength(serialized, "utf8"),
    sideEffectsPerformed: false,
  });
}
