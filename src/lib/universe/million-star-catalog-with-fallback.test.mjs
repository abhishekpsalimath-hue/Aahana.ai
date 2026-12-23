import test from "node:test";
import assert from "node:assert/strict";
import { createUniverseStarCatalogWithFallback } from "./million-star-catalog-with-fallback.mjs";

function fakeTimers() {
  const pending = [];
  return {
    pending,
    schedule(callback) {
      const handle = { callback, cancelled: false };
      pending.push(handle);
      return handle;
    },
    cancel(handle) { handle.cancelled = true; },
    runAll() {
      while (pending.length) {
        const handle = pending.shift();
        if (!handle.cancelled) handle.callback();
      }
    },
  };
}

function fakeWorker() {
  return {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage() {},
    terminate() { this.terminated = true; },
    emitError() { this.onerror?.({ message: "internal worker detail" }); },
  };
}

test("uses a bounded chunked catalogue when worker construction fails", () => {
  const timers = fakeTimers();
  const completed = [];
  const fallbackReasons = [];
  createUniverseStarCatalogWithFallback({
    target: 180_000,
    workerFactory: () => { throw new Error("worker unavailable"); },
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => fallbackReasons.push(error.message),
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
  });
  timers.runAll();
  assert.deepEqual(fallbackReasons, ["The Universe star catalogue worker is unavailable."]);
  assert.equal(completed.length, 1);
  assert.equal(completed[0].target, 12_000);
  assert.equal(completed[0].positions.length, 36_000);
});

test("falls back after a worker runtime error and does not expose raw diagnostics", () => {
  const timers = fakeTimers();
  const worker = fakeWorker();
  const completed = [];
  const reasons = [];
  createUniverseStarCatalogWithFallback({
    target: 80_000,
    workerFactory: () => worker,
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => reasons.push(error.message),
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
  });
  worker.emitError();
  timers.runAll();
  assert.deepEqual(reasons, ["The Universe star catalogue worker failed."]);
  assert.equal(completed[0].target, 12_000);
  assert.equal(worker.terminated, true);
});

test("cancels fallback generation and ignores late completion", () => {
  const timers = fakeTimers();
  const worker = fakeWorker();
  let completed = false;
  const cancel = createUniverseStarCatalogWithFallback({
    target: 80_000,
    workerFactory: () => worker,
    onComplete: () => { completed = true; },
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
  });
  worker.emitError();
  cancel();
  timers.runAll();
  assert.equal(completed, false);
  assert.equal(worker.terminated, true);
});
