import test from "node:test";
import assert from "node:assert/strict";
import { createToolCallStreamSession } from "./tool-call-stream-session.mjs";

const firstFragment = {
  choices: [{ index: 0, delta: { tool_calls: [
    { index: 0, id: "call_", type: "function", function: { name: "lookup", arguments: '{"city":' } },
  ] } }],
};
const secondFragment = {
  choices: [{ index: 0, delta: { tool_calls: [
    { index: 0, id: "one", function: { arguments: '"Bengaluru"}' } },
  ] } }],
};

test("exposes complete calls only after a clean tool_calls terminal", () => {
  const session = createToolCallStreamSession();
  assert.equal(session.push(firstFragment).pending, 1);
  assert.equal(session.push(secondFragment).pending, 1);
  assert.deepEqual(session.finish("tool_calls"), {
    state: "completed",
    code: "tool_calls_ready",
    calls: [{ index: 0, id: "call_one", name: "lookup", arguments: { city: "Bengaluru" } }],
  });
  assert.equal(session.getState(), "completed");
});

test("rejects a tool_calls terminal that contains no tool-call deltas", () => {
  const session = createToolCallStreamSession();
  session.push({ choices: [{ index: 0, delta: { content: "ordinary text" } }] });
  assert.deepEqual(session.finish("tool_calls"), {
    state: "failed",
    code: "missing_tool_calls",
    calls: [],
  });
  assert.equal(session.getState(), "failed");
});

test("discards pending fragments on ordinary completion", () => {
  const session = createToolCallStreamSession();
  session.push(firstFragment);
  assert.deepEqual(session.finish("stop"), {
    state: "completed",
    code: "tool_calls_discarded_without_tool_terminal",
    calls: [],
  });
});

test("cancellation never exposes partial calls and is terminal", () => {
  const session = createToolCallStreamSession();
  session.push(firstFragment);
  assert.deepEqual(session.cancel(), {
    state: "cancelled",
    code: "tool_stream_cancelled",
    calls: [],
  });
  assert.equal(session.push(secondFragment).code, "stream_already_terminal");
  assert.equal(session.finish("tool_calls").code, "stream_already_terminal");
});

test("provider or transport failure never exposes partial calls", () => {
  const session = createToolCallStreamSession();
  session.push(firstFragment);
  assert.deepEqual(session.fail(), {
    state: "failed",
    code: "tool_stream_failed",
    calls: [],
  });
});

test("malformed provider events fail closed", () => {
  const session = createToolCallStreamSession();
  assert.equal(session.push({}).code, "malformed_provider_event");
  assert.equal(session.getState(), "failed");
  assert.deepEqual(session.finish("tool_calls").calls, []);
});

test("rejects malformed argument JSON at a clean tool_calls terminal", () => {
  const session = createToolCallStreamSession();
  session.push(firstFragment);
  const result = session.finish("tool_calls");
  assert.equal(result.state, "failed");
  assert.equal(result.code, "malformed_tool_arguments");
  assert.deepEqual(result.calls, []);
});

test("bounds decoded provider event count", () => {
  const session = createToolCallStreamSession({ maxEvents: 1 });
  assert.equal(session.push({ choices: [{ index: 0, delta: { content: "a" } }] }).state, "open");
  assert.equal(session.push({ choices: [{ index: 0, delta: { content: "b" } }] }).code, "tool_stream_event_limit_exceeded");
  assert.equal(session.getState(), "failed");
  assert.equal(session.getEventCount(), 2);
});

test("validates event limits and keeps result arrays immutable", () => {
  assert.throws(() => createToolCallStreamSession({ maxEvents: 0 }), /1 to 8192/);
  const session = createToolCallStreamSession();
  const result = session.finish("stop");
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.calls), true);
});

test("a completed tool-call terminal cannot be finalized a second time", () => {
  const session = createToolCallStreamSession();
  session.push(firstFragment);
  session.push(secondFragment);

  const completed = session.finish("tool_calls");
  assert.equal(completed.code, "tool_calls_ready");
  assert.equal(completed.calls.length, 1);

  assert.deepEqual(session.finish("tool_calls"), {
    state: "completed",
    code: "stream_already_terminal",
    calls: [],
  });
  assert.equal(session.getState(), "completed");
});


test("every terminal path clears pending fragment state", () => {
  const sessions = [
    [createToolCallStreamSession(), "cancel"],
    [createToolCallStreamSession(), "fail"],
    [createToolCallStreamSession(), "ordinary"],
    [createToolCallStreamSession({ maxEvents: 1 }), "event-limit"],
    [createToolCallStreamSession(), "clean"],
  ];

  for (const [session, terminal] of sessions) {
    session.push(firstFragment);
    if (terminal === "cancel") session.cancel();
    else if (terminal === "fail") session.fail();
    else if (terminal === "ordinary") session.finish("stop");
    else if (terminal === "event-limit") session.push(secondFragment);
    else session.finish("tool_calls");
    assert.equal(session.getPendingCount(), 0, terminal);
    assert.notEqual(session.getState(), "open", terminal);
  }
});

test("empty-choice events preserve previously accumulated tool-call fragments", () => {
  const session = createToolCallStreamSession();
  assert.equal(session.push(firstFragment).pending, 1);
  assert.deepEqual(session.push({ choices: [] }), {
    state: "open",
    code: "no_tool_calls",
    pending: 1,
    eventCount: 2,
  });
  assert.equal(session.push(secondFragment).pending, 1);
  assert.deepEqual(session.finish("tool_calls"), {
    state: "completed",
    code: "tool_calls_ready",
    calls: [{ index: 0, id: "call_one", name: "lookup", arguments: { city: "Bengaluru" } }],
  });
});
