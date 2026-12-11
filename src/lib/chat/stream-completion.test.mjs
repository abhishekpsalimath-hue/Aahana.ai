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


test("does not close a cancelled client stream after persistence settles", async () => {
  let cancelled = false;
  let closeCount = 0;
  let resolvePersistence;
  const persistence = new Promise((resolve) => { resolvePersistence = resolve; });
  const completion = finishAssistantStream({
    reply: "Aahana response",
    persist: () => persistence,
    shouldClose: () => !cancelled,
    close: () => { closeCount += 1; },
  });
  cancelled = true;
  resolvePersistence();
  await completion;
  assert.equal(closeCount, 0);
});

test("closes when the cancellation guard itself throws", async () => {
  let closeCount = 0;
  await finishAssistantStream({
    reply: "Aahana response",
    persist: async () => {},
    shouldClose: () => { throw new Error("guard failed"); },
    close: () => { closeCount += 1; },
  });
  assert.equal(closeCount, 1);
});

test("deduplicates concurrent and repeated provider finish notifications", async () => {
  const { createAssistantStreamFinalizer } = await import("./stream-completion.mjs");
  const finalize = createAssistantStreamFinalizer();
  const calls = [];
  let resolvePersistence;
  const persistence = new Promise((resolve) => { resolvePersistence = resolve; });
  const options = {
    reply: "Aahana response",
    persist: () => { calls.push("persist"); return persistence; },
    close: () => calls.push("close"),
  };
  const first = finalize(options);
  const second = finalize(options);
  assert.equal(first, second);
  resolvePersistence();
  await Promise.all([first, second, finalize(options)]);
  assert.deepEqual(calls, ["persist", "close"]);
});
