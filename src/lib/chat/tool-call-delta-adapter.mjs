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

function arrayItem(array, index) {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(array, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return { ok: false };
    return { ok: true, value: descriptor.value };
  } catch {
    return { ok: false };
  }
}

/**
 * Adapts one already-decoded OpenAI-compatible SSE payload to the bounded
 * tool-call accumulator. It never parses text, executes tools, or invokes
 * provider/network code. The caller owns stream framing and cancellation.
 */
export function pushToolCallPayload(accumulator, payload) {
  if (!accumulator || typeof accumulator.push !== "function") {
    return Object.freeze({ ok: false, code: "invalid_tool_accumulator", pending: 0 });
  }

  try {
    const choicesField = ownData(payload, "choices");
    if (!choicesField.ok || !choicesField.present || !Array.isArray(choicesField.value)) {
      return Object.freeze({ ok: false, code: "malformed_provider_event", pending: 0 });
    }

    const choices = choicesField.value;
    if (choices.length === 0) {
      return Object.freeze({ ok: true, kind: "no_tool_calls", pending: 0 });
    }
    // This adapter supports one completion choice only. Reject the entire
    // event rather than silently ignoring additional choices and returning
    // an incomplete tool-call set as if it were valid.
    if (choices.length !== 1) {
      return Object.freeze({ ok: false, code: "unexpected_choice_count", pending: 0 });
    }

    const firstChoice = arrayItem(choices, 0);
    if (!firstChoice.ok || !isPlainRecord(firstChoice.value)) {
      return Object.freeze({ ok: false, code: "malformed_provider_event", pending: 0 });
    }

    const choiceIndex = ownData(firstChoice.value, "index");
    if (!choiceIndex.ok || (choiceIndex.present && choiceIndex.value !== 0)) {
      return Object.freeze({ ok: false, code: "unexpected_choice_index", pending: 0 });
    }

    const deltaField = ownData(firstChoice.value, "delta");
    if (!deltaField.ok || !deltaField.present || !isPlainRecord(deltaField.value)) {
      return Object.freeze({ ok: false, code: "malformed_provider_event", pending: 0 });
    }

    const toolCallsField = ownData(deltaField.value, "tool_calls");
    if (!toolCallsField.ok) {
      return Object.freeze({ ok: false, code: "malformed_provider_event", pending: 0 });
    }
    if (!toolCallsField.present) {
      return Object.freeze({ ok: true, kind: "no_tool_calls", pending: 0 });
    }

    const result = accumulator.push(toolCallsField.value);
    if (!result || result.ok !== true) {
      return Object.freeze({
        ok: false,
        code: typeof result?.code === "string" ? result.code : "malformed_tool_delta",
        pending: 0,
      });
    }
    return Object.freeze({
      ok: true,
      kind: "tool_calls",
      pending: Number.isSafeInteger(result.pending) ? result.pending : 0,
    });
  } catch {
    return Object.freeze({ ok: false, code: "malformed_provider_event", pending: 0 });
  }
}
