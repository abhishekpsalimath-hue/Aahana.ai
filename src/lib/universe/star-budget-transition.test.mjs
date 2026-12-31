import test from "node:test";
import assert from "node:assert/strict";
import { createDebouncedStarBudgetTransition } from "./star-budget-transition.mjs";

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

test("coalesces repeated resize profiles and builds only the latest requested tier", () => {
  const timers = fakeTimers();
  const builds = [];
  const ready = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 1_000_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target, onComplete) {
      const build = { target, onComplete, cancelled: false };
      builds.push(build);
      return () => { build.cancelled = true; };
    },
    onReady: (value, target) => ready.push({ value, target }),
  });

  transition.request(180_000);
  transition.request(80_000);
  transition.request(1_000_000);
  transition.request(180_000);
  timers.runAll();

  assert.deepEqual(builds.map(({ target }) => target), [180_000]);
  builds[0].onComplete("compact-buffer");
  assert.deepEqual(ready, [{ value: "compact-buffer", target: 180_000 }]);
});

test("cancels an in-flight tier when a newer resize profile arrives", () => {
  const timers = fakeTimers();
  const builds = [];
  const ready = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 1_000_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target, onComplete) {
      const build = { target, onComplete, cancelled: false };
      builds.push(build);
      return () => { build.cancelled = true; };
    },
    onReady: (value, target) => ready.push({ value, target }),
  });

  transition.request(180_000);
  timers.runAll();
  transition.request(80_000);
  builds[0].onComplete("stale-compact-buffer");
  timers.runAll();
  builds[1].onComplete("low-power-buffer");

  assert.equal(builds[0].cancelled, true);
  assert.deepEqual(ready, [{ value: "low-power-buffer", target: 80_000 }]);
});

test("returning to the active tier cancels pending work without a rebuild", () => {
  const timers = fakeTimers();
  const builds = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 1_000_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target) {
      builds.push(target);
      return () => {};
    },
    onReady: () => {},
  });

  transition.request(180_000);
  transition.request(1_000_000);
  timers.runAll();
  assert.deepEqual(builds, []);
});

test("dispose cancels pending transitions and ignores late completions", () => {
  const timers = fakeTimers();
  let completed = 0;
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 1_000_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build() {
      return () => {};
    },
    onReady: () => { completed += 1; },
  });

  transition.request(180_000);
  transition.dispose();
  timers.runAll();
  assert.equal(completed, 0);
});


test("reports a synchronous build failure and permits a later tier request", () => {
  const timers = fakeTimers();
  const failures = [];
  const builds = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 1_000_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target, onComplete) {
      builds.push(target);
      if (target === 180_000) throw new Error("worker unavailable");
      return () => {};
    },
    onReady: () => {},
    onError: (error, target) => failures.push({ message: error.message, target }),
  });

  transition.request(180_000);
  timers.runAll();
  assert.deepEqual(failures, [{ message: "worker unavailable", target: 180_000 }]);

  transition.request(80_000);
  timers.runAll();
  assert.deepEqual(builds, [180_000, 80_000]);
});

test("does not retain a stale disposer when a build completes synchronously", () => {
  const timers = fakeTimers();
  let cancelCount = 0;
  const ready = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 1_000_000,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target, onComplete) {
      onComplete("ready");
      return () => { cancelCount += 1; };
    },
    onReady: (value, target) => ready.push({ value, target }),
  });

  transition.request(180_000);
  timers.runAll();
  transition.dispose();
  assert.deepEqual(ready, [{ value: "ready", target: 180_000 }]);
  assert.equal(cancelCount, 1);
});

test("forwards asynchronous worker failure and permits retrying the same tier", () => {
  const timers = fakeTimers();
  const builds = [];
  const failures = [];
  const ready = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 0,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target, onComplete, onBuildError) {
      const build = { target, onComplete, onBuildError, cancelled: false };
      builds.push(build);
      return () => { build.cancelled = true; };
    },
    onReady: (value, target) => ready.push({ value, target }),
    onError: (error, target) => failures.push({ message: error.message, target }),
  });

  transition.request(1_000_000);
  timers.runAll();
  builds[0].onBuildError(new Error("worker unavailable"));

  assert.deepEqual(failures, [{ message: "worker unavailable", target: 1_000_000 }]);
  transition.request(1_000_000);
  timers.runAll();
  assert.equal(builds.length, 2);

  builds[1].onComplete("million-star-buffer");
  assert.deepEqual(ready, [{ value: "million-star-buffer", target: 1_000_000 }]);
  transition.dispose();
  assert.equal(builds[1].cancelled, false);
});

test("retries the same tier after a synchronous build exception", () => {
  const timers = fakeTimers();
  let attempts = 0;
  const failures = [];
  const transition = createDebouncedStarBudgetTransition({
    initialTarget: 0,
    schedule: timers.schedule,
    cancelSchedule: timers.cancel,
    build(target) {
      attempts += 1;
      if (attempts === 1) throw new Error("worker construction failed");
      return () => {};
    },
    onReady: () => {},
    onError: (error, target) => failures.push({ message: error.message, target }),
  });

  transition.request(180_000);
  timers.runAll();
  transition.request(180_000);
  timers.runAll();

  assert.equal(attempts, 2);
  assert.deepEqual(failures, [{ message: "worker construction failed", target: 180_000 }]);
});
