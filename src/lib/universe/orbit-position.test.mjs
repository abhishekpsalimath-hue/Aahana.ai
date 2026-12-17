import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseOrbitOffset } from "./orbit-position.mjs";

test("keeps the camera on a constant-radius sphere at the equator", () => {
  const offset = getUniverseOrbitOffset({ yaw: Math.PI / 2, pitch: 0, distance: 20 });
  assert.ok(Math.abs(offset.x - 20) < 1e-10);
  assert.equal(offset.y, 0);
  assert.ok(Math.abs(offset.z) < 1e-10);
  assert.ok(Math.abs(Math.hypot(offset.x, offset.y, offset.z) - 20) < 1e-10);
});

test("reaches the upper and lower celestial hemispheres", () => {
  const upper = getUniverseOrbitOffset({ yaw: 0, pitch: Math.PI / 3, distance: 12 });
  const lower = getUniverseOrbitOffset({ yaw: 0, pitch: -Math.PI / 3, distance: 12 });
  assert.ok(Math.abs(upper.y - 12 * Math.sin(Math.PI / 3)) < 1e-10);
  assert.ok(Math.abs(lower.y + 12 * Math.sin(Math.PI / 3)) < 1e-10);
  assert.ok(Math.abs(Math.hypot(upper.x, upper.y, upper.z) - 12) < 1e-10);
  assert.ok(Math.abs(Math.hypot(lower.x, lower.y, lower.z) - 12) < 1e-10);
});

test("wraps a complete yaw rotation without changing the camera position", () => {
  const first = getUniverseOrbitOffset({ yaw: 0.7, pitch: 0.3, distance: 17 });
  const rotated = getUniverseOrbitOffset({ yaw: 0.7 + Math.PI * 2, pitch: 0.3, distance: 17 });
  for (const axis of ["x", "y", "z"]) assert.ok(Math.abs(first[axis] - rotated[axis]) < 1e-10);
});

test("clamps pitch to the safe near-pole range without collapsing orbit radius", () => {
  const upper = getUniverseOrbitOffset({ pitch: 20, distance: 9 });
  const lower = getUniverseOrbitOffset({ pitch: -20, distance: 9 });
  assert.ok(upper.y > 8.9);
  assert.ok(lower.y < -8.9);
  assert.ok(Math.abs(Math.hypot(upper.x, upper.y, upper.z) - 9) < 1e-10);
  assert.ok(Math.abs(Math.hypot(lower.x, lower.y, lower.z) - 9) < 1e-10);
});
