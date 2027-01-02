const DEFAULT_MAX_CALLS = 8;
const DEFAULT_MAX_ARGUMENT_CHARS = 64 * 1024;

function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  } catch {
    return false;
  }
}

function readOwnData(record, key) {
  if (!isPlainRecord(record)) return { ok: false };
  try {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor) return { ok: true, present: false };
    if (!Object.hasOwn(descriptor, "value")) return { ok: false };
    return { ok: true, present: true, value: descriptor.value };
  } catch {
    return { ok: false };
  }
}

function failure(code) {
  return Object.freeze({ ok: false, code, calls: [] });
}

/**
 * Incrementally assembles OpenAI-compatible streamed function tool-call deltas.
 * This module only parses and validates data. It never invokes a tool.
 */
export function createToolCallAccumulator({
  maxCalls = DEFAULT_MAX_CALLS,
  maxArgumentChars = DEFAULT_MAX_ARGUMENT_CHARS,
} = {}) {
  if (!Number.isSafeInteger(maxCalls) || maxCalls < 1 || maxCalls > 32) {
    throw new RangeError("The tool-call limit must be an integer from 1 to 32.");
  }
  if (!Number.isSafeInteger(maxArgumentChars) || maxArgumentChars < 1) {
    throw new RangeError("The argument limit must be a positive safe integer.");
  }

  const entries = new Map();
  let closed = false;
  let invalidCode = null;

  function push(deltas) {
    if (closed) throw new Error("The tool-call accumulator is already closed.");
    if (invalidCode) return failure(invalidCode);
    if (!Array.isArray(deltas)) {
      invalidCode = "malformed_tool_delta";
      return failure(invalidCode);
    }

    let length;
    try {
      length = deltas.length;
      if (!Number.isSafeInteger(length) || length > maxCalls) {
        invalidCode = "tool_call_limit_exceeded";
        return failure(invalidCode);
      }
      for (let position = 0; position < length; position += 1) {
        const itemDescriptor = Object.getOwnPropertyDescriptor(deltas, String(position));
        if (!itemDescriptor || !Object.hasOwn(itemDescriptor, "value")) {
          invalidCode = "malformed_tool_delta";
          return failure(invalidCode);
        }
        const delta = itemDescriptor.value;
        const indexField = readOwnData(delta, "index");
        const functionField = readOwnData(delta, "function");
        const typeField = readOwnData(delta, "type");
        const idField = readOwnData(delta, "id");

        if (!indexField.ok || !indexField.present ||
            !Number.isSafeInteger(indexField.value) ||
            indexField.value < 0 || indexField.value >= maxCalls ||
            !functionField.ok || !functionField.present ||
            !isPlainRecord(functionField.value) ||
            !typeField.ok || (typeField.present && typeField.value !== "function") ||
            !idField.ok || (idField.present && typeof idField.value !== "string")) {
          invalidCode = "malformed_tool_delta";
          return failure(invalidCode);
        }

        const nameField = readOwnData(functionField.value, "name");
        const argsField = readOwnData(functionField.value, "arguments");
        if (!nameField.ok || (nameField.present && typeof nameField.value !== "string") ||
            !argsField.ok || (argsField.present && typeof argsField.value !== "string")) {
          invalidCode = "malformed_tool_delta";
          return failure(invalidCode);
        }

        const index = indexField.value;
        let entry = entries.get(index);
        if (!entry) {
          if (entries.size >= maxCalls) {
            invalidCode = "tool_call_limit_exceeded";
            return failure(invalidCode);
          }
          entry = { id: "", name: "", argumentsText: "" };
          entries.set(index, entry);
        }

        if (idField.present) entry.id += idField.value;
        if (nameField.present) entry.name += nameField.value;
        if (argsField.present) entry.argumentsText += argsField.value;

        if (entry.id.length > 128 || entry.name.length > 128 ||
            entry.argumentsText.length > maxArgumentChars) {
          invalidCode = "tool_call_limit_exceeded";
          return failure(invalidCode);
        }
      }
    } catch {
      invalidCode = "malformed_tool_delta";
      return failure(invalidCode);
    }
    return Object.freeze({ ok: true, pending: entries.size });
  }

  function finish() {
    if (closed) throw new Error("The tool-call accumulator is already closed.");
    closed = true;
    if (invalidCode) return failure(invalidCode);
    if (entries.size === 0) return Object.freeze({ ok: true, calls: [] });

    const ordered = [...entries.entries()].sort(([a], [b]) => a - b);
    const calls = [];
    const ids = new Set();

    for (let position = 0; position < ordered.length; position += 1) {
      const [index, entry] = ordered[position];
      if (index !== position || !entry.id || !/^[A-Za-z0-9_-]{1,128}$/.test(entry.id) ||
          !/^[A-Za-z0-9_.-]{1,128}$/.test(entry.name) || !entry.argumentsText) {
        return failure("incomplete_tool_call");
      }
      if (ids.has(entry.id)) return failure("duplicate_tool_call_id");
      ids.add(entry.id);

      let args;
      try {
        args = JSON.parse(entry.argumentsText);
      } catch {
        return failure("malformed_tool_arguments");
      }
      if (!isPlainRecord(args)) return failure("malformed_tool_arguments");
      calls.push(Object.freeze({ index, id: entry.id, name: entry.name, arguments: args }));
    }

    return Object.freeze({ ok: true, calls: Object.freeze(calls) });
  }

  function discard() {
    entries.clear();
    closed = true;
  }

  return Object.freeze({ push, finish, discard });
}
