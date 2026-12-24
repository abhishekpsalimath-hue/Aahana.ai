import test from "node:test";
import assert from "node:assert/strict";
import { createUniverseStarCatalogWithFallback } from "./million-star-catalog-with-fallback.mjs";

function fakeTimers() {
  const pending = [];
  return {
    pending,
    schedule(callback) { const handle = { callback, cancelled: false }; pending.push(handle); return handle; },
    cancel(handle) { handle.cancelled = true; },
    runAll() { while (pending.length) { const handle = pending.shift(); if (!handle.cancelled) handle.callback(); } },
  };
}

function fakeWorker() {
  return {
    onmessage: null, onerror: null, onmessageerror: null,
    postMessage() {}, terminate() { this.terminated = true; },
    emitError() { this.onerror?.({ message: "internal worker detail" }); },
  };
}

test("uses a bounded chunked catalog when worker construction fails", () => {
  const timers = fakeTimers(), completed = [], reasons = [];
  createUniverseStarCatalogWithFallback({
    target: 180_000, workerFactory: () => { throw new Error("worker unavailable"); },
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => reasons.push(error.message),
    schedule: timers.schedule, cancelSchedule: timers.cancel,
  });
  timers.runAll();
  assert.deepEqual(reasons, ["The Universe star catalogue worker is unavailable."]);
  assert.equal(completed.length, 1);
  assert.equal(completed[0].target, 12_000);
  assert.equal(completed[0].positions.length, 36_000);
});

test("falls back after a worker runtime error without exposing raw diagnostics", () => {
  const timers = fakeTimers(), worker = fakeWorker(), completed = [], reasons = [];
  createUniverseStarCatalogWithFallback({
    target: 80_000, workerFactory: () => worker,
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => reasons.push(error.message),
    schedule: timers.schedule, cancelSchedule: timers.cancel,
  });
  worker.emitError();
  timers.runAll();
  assert.deepEqual(reasons, ["The Universe star catalogue worker failed."]);
  assert.equal(completed[0].target, 12_000);
  assert.equal(worker.terminated, true);
});

test("cancels fallback generation and ignores late completion", () => {
  const timers = fakeTimers(), worker = fakeWorker();
  let completed = false;
  const cancel = createUniverseStarCatalogWithFallback({
    target: 80_000, workerFactory: () => worker,
    onComplete: () => { completed = true; },
    schedule: timers.schedule, cancelSchedule: timers.cancel,
  });
  worker.emitError();
  cancel();
  timers.runAll();
  assert.equal(completed, false);
  assert.equal(worker.terminated, true);
});

test("falls back when the worker returns a malformed catalog", () => {
  const timers = fakeTimers(), worker = fakeWorker(), completed = [], reasons = [];
  createUniverseStarCatalogWithFallback({
    target: 80_000, workerFactory: () => worker,
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => reasons.push(error.message),
    schedule: timers.schedule, cancelSchedule: timers.cancel,
  });
  worker.onmessage?.({ data: { type: "complete", buffers: { target: 80_000, positions: new Float32Array(3) } } });
  timers.runAll();
  assert.deepEqual(reasons, ["The Universe star catalogue worker returned invalid buffers."]);
  assert.equal(completed[0].target, 12_000);
  assert.equal(worker.terminated, true);
});

test("falls back when the worker response cannot be deserialized", () => {
  const timers = fakeTimers(), worker = fakeWorker(), completed = [], reasons = [];
  createUniverseStarCatalogWithFallback({
    target: 80_000, workerFactory: () => worker,
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => reasons.push(error.message),
    schedule: timers.schedule, cancelSchedule: timers.cancel,
  });
  worker.onmessageerror?.();
  timers.runAll();
  assert.deepEqual(reasons, ["The Universe star catalogue worker response was invalid."]);
  assert.equal(completed[0].target, 12_000);
  assert.equal(worker.terminated, true);
});

test("falls back when the worker reports a generation error", () => {
  const timers = fakeTimers(), worker = fakeWorker(), completed = [], reasons = [];
  createUniverseStarCatalogWithFallback({
    target: 80_000, workerFactory: () => worker,
    onComplete: (buffers) => completed.push(buffers),
    onFallback: (error) => reasons.push(error.message),
    schedule: timers.schedule, cancelSchedule: timers.cancel,
  });
  worker.onmessage?.({ data: { type: "error", message: "raw internal failure" } });
  timers.runAll();
  assert.deepEqual(reasons, ["The Universe star catalogue could not be prepared."]);
  assert.equal(completed[0].target, 12_000);
  assert.equal(worker.terminated, true);
});
