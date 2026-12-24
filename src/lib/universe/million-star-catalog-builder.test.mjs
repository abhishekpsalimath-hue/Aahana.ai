import test from "node:test";
import assert from "node:assert/strict";
import { createUniverseStarCatalogBuffers } from "./million-star-catalog-builder.mjs";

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

test("builds no more than 12,000 fallback stars in bounded chunks", () => {
  const timers = fakeTimers();
  let result = null;
  createUniverseStarCatalogBuffers({
    target: 12_000,
    chunkSize: 2_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    onComplete: (buffers) => { result = buffers; },
  });
  assert.equal(timers.pending.length, 1);
  timers.runAll();
  assert.equal(result.target, 12_000);
  assert.equal(result.positions.length, 36_000);
  assert.equal(result.colors.length, 36_000);
  assert.equal(result.sizes.length, 12_000);
  assert.equal(result.opacities.length, 12_000);
});

test("rejects any fallback target above the hard 12,000-star ceiling", () => {
  assert.throws(() => createUniverseStarCatalogBuffers({
    target: 12_001,
    schedule: () => 1,
    cancelSchedule: () => {},
    onComplete: () => {},
  }), RangeError);
});

test("cancellation stops later chunks and suppresses completion", () => {
  const timers = fakeTimers();
  let completed = false;
  const cancel = createUniverseStarCatalogBuffers({
    target: 12_000,
    chunkSize: 2_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    onComplete: () => { completed = true; },
  });
  timers.pending.shift().callback();
  cancel();
  timers.runAll();
  assert.equal(completed, false);
});
