import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUniverseOrbitState } from "./orbit-state.mjs";

test("wraps yaw into the canonical interval after repeated full rotations", () => {
  const rotations = 2 * Math.PI * 10000 + 0.75;
  const state = normalizeUniverseOrbitState({ yaw: rotations, pitch: 0.2 });
  assert.ok(state.yaw >= -Math.PI && state.yaw < Math.PI);
  assert.ok(Math.abs(state.yaw - 0.75) < 1e-8);
  assert.equal(state.pitch, 0.2);
});

test("normalizes negative and boundary yaw values consistently", () => {
  assert.ok(Math.abs(normalizeUniverseOrbitState({ yaw: -Math.PI }).yaw + Math.PI) < 1e-12);
  assert.ok(Math.abs(normalizeUniverseOrbitState({ yaw: Math.PI }).yaw + Math.PI) < 1e-12);
  assert.ok(Math.abs(normalizeUniverseOrbitState({ yaw: -5 * Math.PI }).yaw + Math.PI) < 1e-12);
});

test("clamps pitch away from camera pole singularities", () => {
  assert.equal(normalizeUniverseOrbitState({ yaw: 0, pitch: 9 }).pitch, 1.48);
  assert.equal(normalizeUniverseOrbitState({ yaw: 0, pitch: -9 }).pitch, -1.48);
});

test("uses safe defaults for non-finite angles", () => {
  assert.deepEqual(
    normalizeUniverseOrbitState({ yaw: Number.NaN, pitch: Number.POSITIVE_INFINITY }),
    { yaw: 0, pitch: 0 },
  );
});

test("honors valid custom pitch bounds", () => {
  assert.deepEqual(
    normalizeUniverseOrbitState({ yaw: 4 * Math.PI + 0.5, pitch: 2, minPitch: -1, maxPitch: 1 }),
    { yaw: 0.5, pitch: 1 },
  );
});
