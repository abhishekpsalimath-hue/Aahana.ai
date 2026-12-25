import test from "node:test";
import assert from "node:assert/strict";
import { createToolCallAccumulator } from "./tool-call-assembly.mjs";

test("assembles fragmented ids, names, and JSON arguments across deltas", () => {
  const accumulator = createToolCallAccumulator();
  assert.equal(accumulator.push([{ index: 0, id: "call_", type: "function", function: { name: "get_", arguments: "{\"city\":" } }]).ok, true);
  assert.equal(accumulator.push([{ index: 0, id: "abc123", function: { name: "weather", arguments: "\"Bengaluru\"}" } }]).ok, true);
  const result = accumulator.finish();
  assert.equal(result.ok, true);
  assert.deepEqual(result.calls, [{
    index: 0,
    id: "call_abc123",
    name: "get_weather",
    arguments: { city: "Bengaluru" },
  }]);
});

test("assembles multiple calls in index order even when fragments arrive out of order", () => {
  const accumulator = createToolCallAccumulator();
  accumulator.push([
    { index: 1, id: "call_b", type: "function", function: { name: "lookup", arguments: "{\"id\":2}" } },
    { index: 0, id: "call_a", type: "function", function: { name: "search", arguments: "{\"q\":\"x\"}" } },
  ]);
  const result = accumulator.finish();
  assert.equal(result.ok, true);
  assert.deepEqual(result.calls.map((call) => call.name), ["search", "lookup"]);
});

test("never returns executable calls for incomplete or malformed argument JSON", () => {
  const incomplete = createToolCallAccumulator();
  incomplete.push([{ index: 0, id: "call_a", type: "function", function: { name: "search", arguments: "{\"q\":" } }]);
  assert.deepEqual(incomplete.finish(), { ok: false, code: "malformed_tool_arguments", calls: [] });

  const missing = createToolCallAccumulator();
  missing.push([{ index: 0, id: "call_a", type: "function", function: { name: "search" } }]);
  assert.deepEqual(missing.finish(), { ok: false, code: "incomplete_tool_call", calls: [] });
});

test("rejects primitive, array, and null argument payloads", () => {
  for (const raw of ["null", "[]", "42", "\"text\""]) {
    const accumulator = createToolCallAccumulator();
    accumulator.push([{ index: 0, id: "call_a", type: "function", function: { name: "search", arguments: raw } }]);
    assert.equal(accumulator.finish().code, "malformed_tool_arguments");
  }
});

test("rejects duplicate ids and invalid indices", () => {
  const duplicate = createToolCallAccumulator();
  duplicate.push([
    { index: 0, id: "same", type: "function", function: { name: "one", arguments: "{}" } },
    { index: 1, id: "same", type: "function", function: { name: "two", arguments: "{}" } },
  ]);
  assert.equal(duplicate.finish().code, "duplicate_tool_call_id");

  const invalid = createToolCallAccumulator();
  assert.equal(invalid.push([{ index: -1, function: { name: "x", arguments: "{}" } }]).code, "malformed_tool_delta");
  assert.equal(invalid.finish().code, "malformed_tool_delta");
});

test("bounds call count, identifiers, names, and accumulated argument text", () => {
  assert.throws(() => createToolCallAccumulator({ maxCalls: 33 }), /1 to 32/);
  assert.throws(() => createToolCallAccumulator({ maxArgumentChars: 0 }), /positive safe integer/);

  const limited = createToolCallAccumulator({ maxCalls: 1, maxArgumentChars: 8 });
  assert.equal(limited.push([{ index: 0, id: "call_a", type: "function", function: { name: "search", arguments: "{\"long\":" } }]).code, "tool_call_limit_exceeded");
  assert.equal(limited.finish().code, "tool_call_limit_exceeded");
});

test("rejects sparse arrays and accessor-backed delta fields without invoking getters", () => {
  const sparse = [];
  sparse.length = 1;
  const first = createToolCallAccumulator();
  assert.equal(first.push(sparse).code, "malformed_tool_delta");

  let invoked = false;
  const delta = { index: 0, function: { name: "search", arguments: "{}" } };
  Object.defineProperty(delta, "id", { enumerable: true, get() { invoked = true; return "call_a"; } });
  const second = createToolCallAccumulator();
  assert.equal(second.push([delta]).code, "malformed_tool_delta");
  assert.equal(invoked, false);
});

test("does not allow reuse after finalization", () => {
  const accumulator = createToolCallAccumulator();
  assert.deepEqual(accumulator.finish(), { ok: true, calls: [] });
  assert.throws(() => accumulator.push([]), /already closed/);
  assert.throws(() => accumulator.finish(), /already closed/);
});
