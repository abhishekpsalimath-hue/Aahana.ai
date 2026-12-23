import test from "node:test";
import assert from "node:assert/strict";
import { createUniverseStarCatalogChunk } from "./million-star-catalog.mjs";
import { createUniverseStarCatalogBuffers } from "./million-star-catalog-builder.mjs";

function createFakeScheduler() {
  const queue = [];
  return {
    queue,
    schedule(callback) {
      const handle = { callback, cancelled: false };
      queue.push(handle);
      return handle;
    },
    cancel(handle) {
      handle.cancelled = true;
    },
    runNext() {
      const handle = queue.shift();
      if (handle && !handle.cancelled) handle.callback();
    },
    drain() {
      while (queue.length) this.runNext();
    },
  };
}

test("builds a deterministic catalog in bounded chunks", () => {
  const scheduler = createFakeScheduler();
  let result = null;
  createUniverseStarCatalogBuffers({
    target: 25,
    totalCount: 100,
    chunkSize: 10,
    schedule: scheduler.schedule,
    cancelSchedule: scheduler.cancel,
    onComplete: (buffers) => { result = buffers; },
  });

  assert.equal(scheduler.queue.length, 1);
  scheduler.runNext();
  assert.equal(result, null);
  scheduler.runNext();
  assert.equal(result, null);
  scheduler.runNext();

  assert.equal(result.target, 25);
  const expected = createUniverseStarCatalogChunk({
    start: 0, count: 25, totalCount: 100, radius: 92, seed: 20261222,
  });
  assert.deepEqual(result.positions, expected.positions);
  assert.deepEqual(result.colors, expected.colors);
  assert.deepEqual(result.sizes, expected.sizes);
  assert.deepEqual(result.opacities, expected.opacities);
});

test("cancels pending catalog work without publishing a partial result", () => {
  const scheduler = createFakeScheduler();
  let completed = false;
  const cancel = createUniverseStarCatalogBuffers({
    target: 30,
    totalCount: 100,
    chunkSize: 10,
    schedule: scheduler.schedule,
    cancelSchedule: scheduler.cancel,
    onComplete: () => { completed = true; },
  });

  scheduler.runNext();
  cancel();
  scheduler.drain();
  assert.equal(completed, false);
});

test("rejects invalid targets and chunk sizes", () => {
  const scheduler = createFakeScheduler();
  const common = {
    schedule: scheduler.schedule,
    cancelSchedule: scheduler.cancel,
    onComplete: () => {},
  };
  assert.throws(() => createUniverseStarCatalogBuffers({ ...common, target: -1 }), RangeError);
  assert.throws(() => createUniverseStarCatalogBuffers({ ...common, target: 101, totalCount: 100 }), RangeError);
  assert.throws(() => createUniverseStarCatalogBuffers({ ...common, target: 10, chunkSize: 0 }), RangeError);
});
