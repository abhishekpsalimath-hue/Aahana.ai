import test from "node:test";
import assert from "node:assert/strict";
import {
  UNIVERSE_CAMERA_PITCH_LIMIT,
  clampUniversePitch,
  normalizeUniverseYaw,
} from "./camera-orbit-policy.mjs";

const angularDistance = (a, b) => {
  const delta = normalizeUniverseYaw(a - b);
  return Math.abs(delta);
};

test("normalizes yaw across both sides of the full-turn boundary", () => {
  assert.ok(Math.abs(normalizeUniverseYaw(Math.PI + 0.1) - (-Math.PI + 0.1)) < 1e-12);
  assert.ok(Math.abs(normalizeUniverseYaw(-Math.PI - 0.1) - (Math.PI - 0.1)) < 1e-12);
});

test("preserves equivalent camera orientation after any whole number of turns", () => {
  const yaw = 0.73;
  for (const turns of [-8, -2, -1, 1, 2, 8]) {
    assert.ok(angularDistance(normalizeUniverseYaw(yaw + turns * Math.PI * 2), yaw) < 1e-10);
  }
});

test("keeps yaw finite for invalid input", () => {
  assert.equal(normalizeUniverseYaw(Number.NaN), 0);
  assert.equal(normalizeUniverseYaw(Number.POSITIVE_INFINITY), 0);
});

test("clamps pitch before the camera reaches a pole", () => {
  assert.equal(clampUniversePitch(2), UNIVERSE_CAMERA_PITCH_LIMIT);
  assert.equal(clampUniversePitch(-2), -UNIVERSE_CAMERA_PITCH_LIMIT);
  assert.equal(clampUniversePitch(0.4), 0.4);
});

test("handles invalid pitch and unsafe limits deterministically", () => {
  assert.equal(clampUniversePitch(Number.NaN), 0);
  assert.equal(clampUniversePitch(1, Number.NaN), 1);
  assert.equal(clampUniversePitch(2, Math.PI), Math.PI / 2);
});
