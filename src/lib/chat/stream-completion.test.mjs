import test from "node:test";
import assert from "node:assert/strict";
import { finishAssistantStream } from "./stream-completion.mjs";

test("persists a completed non-empty reply before closing the stream", async () => {
  const calls = [];
  await finishAssistantStream({
    reply: "Aahana response",
    persist: async () => calls.push("persist"),
    close: () => calls.push("close"),
  });
  assert.deepEqual(calls, ["persist", "close"]);
});

test("closes the stream when persistence rejects and reports the failure", async () => {
  const calls = [];
  const failure = new Error("synthetic persistence failure");
  await finishAssistantStream({
    reply: "Aahana response",
    persist: async () => { calls.push("persist"); throw failure; },
    onPersistenceError: (error) => calls.push(error),
    close: () => calls.push("close"),
  });
  assert.deepEqual(calls, ["persist", failure, "close"]);
});

test("does not persist an empty reply but still closes the stream", async () => {
  const calls = [];
  await finishAssistantStream({
    reply: "  ",
    persist: async () => calls.push("persist"),
    close: () => calls.push("close"),
  });
  assert.deepEqual(calls, ["close"]);
});

test("diagnostic callback failure cannot prevent stream closure", async () => {
  let closed = false;
  await finishAssistantStream({
    reply: "reply",
    persist: async () => { throw new Error("persist failed"); },
    onPersistenceError: () => { throw new Error("logger failed"); },
    close: () => { closed = true; },
  });
  assert.equal(closed, true);
});

test("requires callable persistence and close handlers", async () => {
  await assert.rejects(finishAssistantStream({ reply: "x", close() {} }), /must be functions/);
  await assert.rejects(finishAssistantStream({ reply: "x", persist() {} }), /must be functions/);
});

test("closes exactly once when persistence throws synchronously", async () => {
  let closeCount = 0;
  const failure = new Error("synchronous persistence failure");
  const reported = [];
  await finishAssistantStream({
    reply: "Aahana response",
    persist: () => { throw failure; },
    onPersistenceError: (error) => reported.push(error),
    close: () => { closeCount += 1; },
  });
  assert.deepEqual(reported, [failure]);
  assert.equal(closeCount, 1);
});

test("skips persistence for non-string replies and still closes once", async () => {
  const calls = [];
  await finishAssistantStream({
    reply: { text: "not a completed string" },
    persist: async () => calls.push("persist"),
    close: () => calls.push("close"),
  });
  assert.deepEqual(calls, ["close"]);
});
