const MAX_TOOL_CALLS = 8;
const MAX_RESULT_NODES = 2000;
const MAX_RESULT_CHARS = 16 * 1024;
const MAX_RESULT_DEPTH = 8;
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function plainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  } catch {
    return false;
  }
}

function ownDataRecord(value, allowedKeys) {
  try {
    if (!plainRecord(value)) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function freezeTree(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const key of Object.keys(value)) freezeTree(value[key]);
    Object.freeze(value);
  }
  return value;
}

function cloneJson(value, budget, depth = 0) {
  if (depth > MAX_RESULT_DEPTH) return { ok: false };
  budget.nodes += 1;
  if (budget.nodes > MAX_RESULT_NODES) return { ok: false };

  if (value === null || typeof value === "boolean") return { ok: true, value };
  if (typeof value === "number") return Number.isFinite(value) ? { ok: true, value } : { ok: false };
  if (typeof value === "string") {
    budget.chars += value.length;
    return budget.chars <= MAX_RESULT_CHARS ? { ok: true, value } : { ok: false };
  }

  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype) return { ok: false };
      const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
      const length = lengthDescriptor && Object.hasOwn(lengthDescriptor, "value")
        ? lengthDescriptor.value
        : null;
      if (!Number.isSafeInteger(length) || length < 0 || length > MAX_RESULT_NODES) return { ok: false };
      const keys = Reflect.ownKeys(value);
      if (keys.length !== length + 1 || !keys.includes("length")) return { ok: false };
      const result = [];
      for (let index = 0; index < length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return { ok: false };
        const item = cloneJson(descriptor.value, budget, depth + 1);
        if (!item.ok) return item;
        result.push(item.value);
      }
      return { ok: true, value: result };
    }

    if (!plainRecord(value)) return { ok: false };
    const keys = Reflect.ownKeys(value);
    if (keys.length > 64) return { ok: false };
    const result = {};
    for (const key of keys) {
      if (typeof key !== "string" || FORBIDDEN_KEYS.has(key)) return { ok: false };
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return { ok: false };
      budget.chars += key.length;
      if (budget.chars > MAX_RESULT_CHARS) return { ok: false };
      const item = cloneJson(descriptor.value, budget, depth + 1);
      if (!item.ok) return item;
      result[key] = item.value;
    }
    return { ok: true, value: result };
  } catch {
    return { ok: false };
  }
}

function validateCalls(value) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && Object.hasOwn(lengthDescriptor, "value")
      ? lengthDescriptor.value
      : null;
    if (!Number.isSafeInteger(length) || length < 1 || length > MAX_TOOL_CALLS) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || !keys.includes("length")) return null;
    const calls = [];
    const indexes = new Set();
    const ids = new Set();

    for (let position = 0; position < length; position += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(position));
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
      const call = ownDataRecord(descriptor.value, new Set(["index", "id", "name", "arguments"]));
      if (!call || !Number.isSafeInteger(call.index) || call.index < 0 ||
          typeof call.id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(call.id) ||
          typeof call.name !== "string" || !/^[A-Za-z0-9_.-]{1,128}$/.test(call.name) ||
          !plainRecord(call.arguments) || indexes.has(call.index) || ids.has(call.id)) return null;
      const budget = { nodes: 0, chars: 0 };
      const args = cloneJson(call.arguments, budget);
      if (!args.ok || !plainRecord(args.value)) return null;
      indexes.add(call.index);
      ids.add(call.id);
      calls.push(Object.freeze({ index: call.index, id: call.id, name: call.name, arguments: freezeTree(args.value) }));
    }
    calls.sort((a, b) => a.index - b.index);
    if (calls.some((call, index) => call.index !== index)) return null;
    return calls;
  } catch {
    return null;
  }
}

function resultValue(value) {
  const record = ownDataRecord(value, new Set(["status", "value"]));
  if (!record || typeof record.status !== "string") return { kind: "failure", code: "malformed_tool_result" };
  if (record.status === "refused") return { kind: "refused", code: "tool_refused" };
  if (record.status !== "ok" || !Object.hasOwn(record, "value")) {
    return { kind: "failure", code: "malformed_tool_result" };
  }
  const budget = { nodes: 0, chars: 0 };
  const cloned = cloneJson(record.value, budget);
  if (!cloned.ok) return { kind: "failure", code: "tool_result_out_of_bounds" };
  return { kind: "ok", value: freezeTree(cloned.value) };
}

function failedResult(results, id, code) {
  return Object.freeze({
    status: results.length ? "partial" : (code === "tool_refused" ? "refused" : "failed"),
    results: Object.freeze(results),
    failure: Object.freeze({ id, code }),
  });
}

/**
 * Executes validated calls only through an injected executor. This module has
 * no provider, network, credential, or registry access of its own. Calls run
 * sequentially with a per-call timeout and bounded, accessor-safe JSON output.
 */
export async function executeToolCalls(calls, { executeTool, timeoutMs = 5000 } = {}) {
  if (typeof executeTool !== "function") {
    return Object.freeze({ status: "failed", results: Object.freeze([]), failure: Object.freeze({ id: null, code: "executor_unavailable" }) });
  }
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) {
    throw new RangeError("Tool timeout must be an integer from 1 to 30000 milliseconds.");
  }

  const validated = validateCalls(calls);
  if (!validated) {
    return Object.freeze({ status: "failed", results: Object.freeze([]), failure: Object.freeze({ id: null, code: "malformed_tool_call" }) });
  }

  const results = [];
  for (const call of validated) {
    const controller = new AbortController();
    let timer;
    let timedOut = false;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        resolve({ kind: "timeout" });
      }, timeoutMs);
    });
    const execution = Promise.resolve()
      .then(() => executeTool(Object.freeze({
        id: call.id,
        name: call.name,
        arguments: call.arguments,
        signal: controller.signal,
      })))
      .then((value) => ({ kind: "value", value }), () => ({ kind: "error" }));

    const settled = await Promise.race([execution, timeout]);
    clearTimeout(timer);
    if (settled.kind === "timeout" || timedOut) return failedResult(results, call.id, "tool_timeout");
    if (settled.kind === "error") return failedResult(results, call.id, "tool_execution_failed");

    const parsed = resultValue(settled.value);
    if (parsed.kind === "refused") return failedResult(results, call.id, parsed.code);
    if (parsed.kind !== "ok") return failedResult(results, call.id, parsed.code);
    results.push(Object.freeze({ id: call.id, name: call.name, value: parsed.value }));
  }

  return Object.freeze({ status: "completed", results: Object.freeze(results), failure: null });
}
