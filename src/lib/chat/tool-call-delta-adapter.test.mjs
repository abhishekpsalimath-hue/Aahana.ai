import test from "node:test";
import assert from "node:assert/strict";
import { createToolCallAccumulator } from "./tool-call-assembly.mjs";
import { pushToolCallPayload } from "./tool-call-delta-adapter.mjs";

test("adapts decoded provider events containing ordinary text without creating tool calls", () => {
  const accumulator = createToolCallAccumulator();
  const result = pushToolCallPayload(accumulator, {
    choices: [{ index: 0, delta: { content: "hello" } }],
  });
  assert.deepEqual(result, { ok: true, kind: "no_tool_calls", pending: 0 });
  assert.deepEqual(accumulator.finish(), { ok: true, calls: [] });
});

test("passes fragmented tool-call deltas to the accumulator across provider events", () => {
  const accumulator = createToolCallAccumulator();
  const first = pushToolCallPayload(accumulator, {
    choices: [{ index: 0, delta: { tool_calls: [
      { index: 0, id: "call_", type: "function", function: { name: "get_", arguments: '{"city":' } },
    ] } }],
  });
  const second = pushToolCallPayload(accumulator, {
    choices: [{ index: 0, delta: { tool_calls: [
      { index: 0, id: "weather", function: { name: "weather", arguments: '"Bengaluru"}' } },
    ] } }],
  });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.deepEqual(accumulator.finish().calls, [{
    index: 0,
    id: "call_weather",
    name: "get_weather",
    arguments: { city: "Bengaluru" },
  }]);
});

test("rejects malformed choices, choice records, and non-zero choice indices", () => {
  const invalid = createToolCallAccumulator();
  assert.equal(pushToolCallPayload(invalid, {}).code, "malformed_provider_event");
  assert.equal(pushToolCallPayload(invalid, { choices: [null] }).code, "malformed_provider_event");
  assert.equal(pushToolCallPayload(invalid, {
    choices: [{ index: 1, delta: { tool_calls: [] } }],
  }).code, "unexpected_choice_index");
});

test("rejects multiple choices instead of silently dropping later tool calls", () => {
  const accumulator = createToolCallAccumulator();
  const result = pushToolCallPayload(accumulator, {
    choices: [
      { index: 0, delta: { content: "first choice" } },
      { index: 1, delta: { tool_calls: [
        { index: 0, id: "call_second", type: "function", function: { name: "second_tool", arguments: "{}" } },
      ] } },
    ],
  });

  assert.deepEqual(result, { ok: false, code: "unexpected_choice_count", pending: 0 });
  assert.deepEqual(accumulator.finish(), { ok: true, calls: [] });
});

test("rejects accessor-backed provider event fields without invoking getters", () => {
  let invoked = false;
  const payload = {};
  Object.defineProperty(payload, "choices", {
    enumerable: true,
    get() { invoked = true; return []; },
  });
  const result = pushToolCallPayload(createToolCallAccumulator(), payload);
  assert.equal(result.code, "malformed_provider_event");
  assert.equal(invoked, false);
});

test("propagates accumulator validation failures as bounded adapter errors", () => {
  const accumulator = createToolCallAccumulator();
  const result = pushToolCallPayload(accumulator, {
    choices: [{ index: 0, delta: { tool_calls: [{ index: -1, function: {} }] } }],
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, "malformed_tool_delta");
  assert.equal(result.pending, 0);
});

test("does not accept an invalid accumulator", () => {
  assert.equal(pushToolCallPayload(null, {}).code, "invalid_tool_accumulator");
});

test("rejects sparse provider choice arrays without reading inherited entries", () => {
  const choices = [];
  choices.length = 1;
  const result = pushToolCallPayload(createToolCallAccumulator(), { choices });
  assert.equal(result.ok, false);
  assert.equal(result.code, "malformed_provider_event");
});

test("rejects accessor-backed nested delta fields without invoking getters", () => {
  let invoked = false;
  const delta = {};
  Object.defineProperty(delta, "tool_calls", {
    enumerable: true,
    get() { invoked = true; return []; },
  });
  const result = pushToolCallPayload(createToolCallAccumulator(), {
    choices: [{ index: 0, delta }],
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, "malformed_provider_event");
  assert.equal(invoked, false);
});


test("rejects multiple choices when both contain tool calls before forwarding either", () => {
  const accumulator = createToolCallAccumulator();
  const result = pushToolCallPayload(accumulator, {
    choices: [
      { index: 0, delta: { tool_calls: [
        { index: 0, id: "call_first", type: "function", function: { name: "first", arguments: "{}" } },
      ] } },
      { index: 1, delta: { tool_calls: [
        { index: 0, id: "call_second", type: "function", function: { name: "second", arguments: "{}" } },
      ] } },
    ],
  });

  assert.deepEqual(result, { ok: false, code: "unexpected_choice_count", pending: 0 });
  assert.deepEqual(accumulator.finish(), { ok: true, calls: [] });
});
