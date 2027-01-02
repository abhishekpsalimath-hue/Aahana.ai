import { createToolCallAccumulator } from "./tool-call-assembly.mjs";
import { pushToolCallPayload } from "./tool-call-delta-adapter.mjs";

const DEFAULT_MAX_EVENTS = 512;

function outcome(state, code, calls = []) {
  return Object.freeze({ state, code, calls: Object.freeze(calls) });
}

/**
 * Owns the terminal lifecycle for a decoded provider tool-call stream.
 * It never executes calls. Only a clean tool_calls terminal may expose a
 * complete accumulator result; every other terminal path discards fragments.
 */
export function createToolCallStreamSession({ maxEvents = DEFAULT_MAX_EVENTS, maxCalls, maxArgumentChars } = {}) {
  if (!Number.isSafeInteger(maxEvents) || maxEvents < 1 || maxEvents > 8192) {
    throw new RangeError("The stream event limit must be an integer from 1 to 8192.");
  }

  const accumulator = createToolCallAccumulator({ maxCalls, maxArgumentChars });
  let state = "open";
  let eventCount = 0;
  let pending = 0;

  function discardPending() {
    pending = 0;
    accumulator.discard();
  }

  function push(payload) {
    if (state !== "open") return outcome(state, "stream_already_terminal");
    eventCount += 1;
    if (eventCount > maxEvents) {
      state = "failed";
      discardPending();
      return outcome(state, "tool_stream_event_limit_exceeded");
    }

    const result = pushToolCallPayload(accumulator, payload);
    if (!result || result.ok !== true) {
      state = "failed";
      discardPending();
      return outcome(state, typeof result?.code === "string" ? result.code : "malformed_provider_event");
    }
    // A non-tool event (including an empty choices heartbeat) does not
    // change fragments already accumulated by earlier provider events.
    if (result.kind !== "no_tool_calls") pending = result.pending;
    return Object.freeze({ state, code: result.kind, pending, eventCount });
  }

  function finish(reason) {
    if (state !== "open") return outcome(state, "stream_already_terminal");
    if (reason !== "tool_calls") {
      state = "completed";
      discardPending();
      return outcome(state, "tool_calls_discarded_without_tool_terminal");
    }
    if (pending === 0) {
      state = "failed";
      discardPending();
      return outcome(state, "missing_tool_calls");
    }

    const result = accumulator.finish();
    state = result.ok ? "completed" : "failed";
    discardPending();
    return result.ok
      ? outcome(state, "tool_calls_ready", result.calls)
      : outcome(state, result.code);
  }

  function cancel() {
    if (state !== "open") return outcome(state, "stream_already_terminal");
    state = "cancelled";
    discardPending();
    return outcome(state, "tool_stream_cancelled");
  }

  function fail() {
    if (state !== "open") return outcome(state, "stream_already_terminal");
    state = "failed";
    discardPending();
    return outcome(state, "tool_stream_failed");
  }

  return Object.freeze({
    push,
    finish,
    cancel,
    fail,
    getState: () => state,
    getEventCount: () => eventCount,
    getPendingCount: () => pending,
  });
}
