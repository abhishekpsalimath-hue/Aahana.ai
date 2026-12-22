import { types as utilTypes } from "node:util";
import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";
import { getDailyAutonomousBacklogSignals } from "./daily-autonomous-backlog.mjs";
import { createDailyAutonomousWorkBatch } from "./daily-autonomous-work-batch.mjs";

const MAX_OUTPUT_BYTES = 60 * 1024;
const MAX_VERIFICATION_BYTES = MAX_OUTPUT_BYTES + 2 * 1024;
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
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(name + " must be an object.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(name + " must be a plain data object.");
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowedKeys.includes(key)) {
      throw new TypeError(name + " contains unsupported fields.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(name + " must not contain accessors or hidden fields.");
    }
  }
}


/** Copy bounded plain JSON data without invoking getters, proxy traps or toJSON hooks. */
function clonePlainJson(value, state = { seen: new WeakSet(), bytes: 0 }, depth = 0) {
  const charge = (serialized) => {
    state.bytes += Buffer.byteLength(serialized, "utf8");
    if (state.bytes > MAX_VERIFICATION_BYTES) {
      throw new TypeError("Output JSON exceeded the maximum verification size.");
    }
  };
  if (depth > 50) throw new TypeError("Output JSON exceeded the maximum nesting depth.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    charge(JSON.stringify(value));
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    charge(JSON.stringify(value));
    return value;
  }
  if (!value || typeof value !== "object" || utilTypes.isProxy(value) || state.seen.has(value)) {
    throw new TypeError("Output must be finite, acyclic plain JSON data.");
  }
  state.seen.add(value);
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_OUTPUT_BYTES) {
      throw new TypeError("Output array is not bounded plain data.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string" || (key !== "length" && !/^(0|[1-9][0-9]*)$/.test(key)))) {
      throw new TypeError("Output arrays must not contain holes or extra properties.");
    }
    charge("[");
    const copy = [];
    for (let i = 0; i < value.length; i += 1) {
      if (i > 0) charge(",");
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Output arrays must contain data values only.");
      }
      copy.push(clonePlainJson(descriptor.value, state, depth + 1));
    }
    charge("]");
    state.seen.delete(value);
    return copy;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Output objects must be plain data objects.");
  charge("{");
  const copy = Object.create(null);
  let index = 0;
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") throw new TypeError("Output objects must not contain symbol keys.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Output objects must contain data values only.");
    }
    if (index > 0) charge(",");
    charge(JSON.stringify(key) + ":");
    copy[key] = clonePlainJson(descriptor.value, state, depth + 1);
    index += 1;
  }
  charge("}");
  state.seen.delete(value);
  return copy;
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
  if (!handler) return false;
  let safeOutput;
  try { safeOutput = clonePlainJson(output); } catch { return false; }
  if (!safeOutput || Array.isArray(safeOutput) ||
      safeOutput.handlerId !== handlerId || safeOutput.workstream !== handler.workstream ||
      safeOutput.actionScope !== "read-only" || safeOutput.sideEffectsPerformed !== false ||
      !Number.isSafeInteger(safeOutput.outputBytes) || safeOutput.outputBytes < 1 ||
      !safeOutput.result || typeof safeOutput.result !== "object" || Array.isArray(safeOutput.result)) return false;
  let serialized;
  try { serialized = JSON.stringify(safeOutput.result); } catch { return false; }
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") !== safeOutput.outputBytes ||
      safeOutput.outputBytes > MAX_OUTPUT_BYTES) return false;
  if (handlerId === "agent.daily-backlog.prepare") {
    const result = safeOutput.result;
    return result.status === "proposal-ready" && result.executionStarted === false &&
      result.persistencePerformed === false && result.ownerApprovalRequired === true &&
      result.batch?.proposedToday === 50 && result.batch?.tasks?.length === 50 &&
      result.batch?.executionStarted === false && result.batch?.persistencePerformed === false;
  }
  if (handlerId === "agent.workstream.inventory") {
    return safeOutput.result.status === "inventory-ready" && safeOutput.result.executionStarted === false &&
      Array.isArray(safeOutput.result.workstreams) &&
      safeOutput.result.workstreams.length === AAHANA_WORKSTREAM_REGISTRY.filter((entry) => entry.id !== "student-mode").length &&
      !safeOutput.result.workstreams.some((entry) => entry.id === "student-mode") &&
      safeOutput.result.excludedWorkstreams?.includes("student-mode") === true;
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
    result: deepFreeze(result),
    outputBytes: Buffer.byteLength(serialized, "utf8"),
    sideEffectsPerformed: false,
  });
}
