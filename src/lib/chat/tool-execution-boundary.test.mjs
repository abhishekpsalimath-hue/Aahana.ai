import test from "node:test";
import assert from "node:assert/strict";
import { executeToolCalls } from "./tool-execution-boundary.mjs";

const calls = [
  { index: 0, id: "call_one", name: "lookup", arguments: { city: "Bengaluru" } },
];

test("executes validated calls sequentially and returns bounded JSON results", async () => {
  const order = [];
  const result = await executeToolCalls(calls, {
    executeTool: async ({ name, arguments: args }) => {
      order.push(name);
      return { status: "ok", value: { city: args.city, count: 2 } };
    },
  });
  assert.deepEqual(order, ["lookup"]);
  assert.equal(result.status, "completed");
  assert.deepEqual(result.results, [{ id: "call_one", name: "lookup", value: { city: "Bengaluru", count: 2 } }]);
  assert.equal(Object.isFrozen(result.results[0].value), true);
});

test("times out a tool, aborts its signal, and returns no executor error details", async () => {
  let signal;
  const result = await executeToolCalls(calls, {
    timeoutMs: 10,
    executeTool: ({ signal: currentSignal }) => {
      signal = currentSignal;
      return new Promise(() => {});
    },
  });
  assert.equal(result.status, "failed");
  assert.deepEqual(result.failure, { id: "call_one", code: "tool_timeout" });
  assert.equal(signal.aborted, true);
  assert.equal(JSON.stringify(result).includes("Bearer"), false);
});

test("does not expose thrown executor messages or secrets", async () => {
  const result = await executeToolCalls(calls, {
    executeTool: async () => { throw new Error("Bearer private-provider-secret"); },
  });
  assert.deepEqual(result.failure, { id: "call_one", code: "tool_execution_failed" });
  assert.equal(JSON.stringify(result).includes("private-provider-secret"), false);
});

test("returns a refusal without exposing refusal details", async () => {
  const result = await executeToolCalls(calls, {
    executeTool: async () => ({ status: "refused", value: "private policy detail" }),
  });
  assert.equal(result.status, "refused");
  assert.deepEqual(result.failure, { id: "call_one", code: "tool_refused" });
  assert.equal(JSON.stringify(result).includes("private policy detail"), false);
});

test("preserves completed results and marks a later timeout as partial", async () => {
  const twoCalls = [
    calls[0],
    { index: 1, id: "call_two", name: "summarize", arguments: { text: "safe" } },
  ];
  let count = 0;
  const result = await executeToolCalls(twoCalls, {
    timeoutMs: 10,
    executeTool: async () => {
      count += 1;
      if (count === 1) return { status: "ok", value: { ready: true } };
      return new Promise(() => {});
    },
  });
  assert.equal(result.status, "partial");
  assert.deepEqual(result.results, [{ id: "call_one", name: "lookup", value: { ready: true } }]);
  assert.deepEqual(result.failure, { id: "call_two", code: "tool_timeout" });
});

test("rejects malformed calls before invoking the executor", async () => {
  let invoked = false;
  const malformed = [{ index: 0, id: "call_one", name: "lookup", arguments: [] }];
  const result = await executeToolCalls(malformed, {
    executeTool: async () => { invoked = true; return { status: "ok", value: {} }; },
  });
  assert.equal(result.status, "failed");
  assert.deepEqual(result.failure, { id: null, code: "malformed_tool_call" });
  assert.equal(invoked, false);
});

test("rejects accessor-backed call arguments without invoking getters", async () => {
  let getterInvoked = false;
  const args = Object.defineProperty({}, "city", {
    enumerable: true,
    get() { getterInvoked = true; return "Bengaluru"; },
  });
  const result = await executeToolCalls([{ ...calls[0], arguments: args }], {
    executeTool: async () => ({ status: "ok", value: {} }),
  });
  assert.equal(result.failure.code, "malformed_tool_call");
  assert.equal(getterInvoked, false);
});

test("rejects accessor-backed and oversized tool results", async () => {
  const accessorResult = Object.defineProperty({ status: "ok" }, "value", {
    enumerable: true,
    get() { throw new Error("must not run"); },
  });
  const first = await executeToolCalls(calls, {
    executeTool: async () => accessorResult,
  });
  assert.equal(first.failure.code, "malformed_tool_result");

  const second = await executeToolCalls(calls, {
    executeTool: async () => ({ status: "ok", value: { text: "x".repeat(17000) } }),
  });
  assert.equal(second.failure.code, "tool_result_out_of_bounds");
});

test("rejects invalid timeout configuration", async () => {
  await assert.rejects(
    executeToolCalls(calls, { executeTool: async () => ({ status: "ok", value: {} }), timeoutMs: 0 }),
    RangeError,
  );
});
