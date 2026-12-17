import test from "node:test";
import assert from "node:assert/strict";
import { applyUniverseOrbitDrag } from "./orbit-drag.mjs";

test("applies horizontal pointer movement as a continuous yaw change", () => {
  const next = applyUniverseOrbitDrag({ yaw: 0.5, pitch: 0.2, deltaX: 25, deltaY: 0 });
  assert.ok(Math.abs(next.yaw - 0.4) < 1e-12);
  assert.equal(next.pitch, 0.2);
});

test("applies vertical pointer movement and keeps pitch inside safe bounds", () => {
  const next = applyUniverseOrbitDrag({ yaw: 0, pitch: 1.47, deltaX: 0, deltaY: 100 });
  assert.equal(next.pitch, 1.48);
});

test("split pointermove and final pointerup deltas equal one continuous drag", () => {
  const afterMove = applyUniverseOrbitDrag({ yaw: 0.8, pitch: 0.1, deltaX: 30, deltaY: 12 });
  const afterRelease = applyUniverseOrbitDrag({
    ...afterMove,
    deltaX: 4,
    deltaY: 3,
  });
  const continuous = applyUniverseOrbitDrag({
    yaw: 0.8,
    pitch: 0.1,
    deltaX: 34,
    deltaY: 15,
  });
  assert.ok(Math.abs(afterRelease.yaw - continuous.yaw) < 1e-12);
  assert.ok(Math.abs(afterRelease.pitch - continuous.pitch) < 1e-12);
});

test("wraps yaw correctly across the 360-degree boundary", () => {
  const next = applyUniverseOrbitDrag({ yaw: -Math.PI + 0.01, pitch: 0, deltaX: 10 });
  assert.ok(next.yaw >= -Math.PI && next.yaw < Math.PI);
});

test("ignores invalid movement deltas safely", () => {
  assert.deepEqual(
    applyUniverseOrbitDrag({ yaw: 0.25, pitch: -0.1, deltaX: Number.NaN, deltaY: Number.POSITIVE_INFINITY }),
    { yaw: 0.25, pitch: -0.1 },
  );
});
