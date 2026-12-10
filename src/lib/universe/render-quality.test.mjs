import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseRenderProfile } from "./render-quality.mjs";

test("caps high-DPI mobile rendering", () => {
  const profile = getUniverseRenderProfile({ compact: true, devicePixelRatio: 3, deviceMemory: 8, hardwareConcurrency: 8 });
  assert.equal(profile.pixelRatio, 0.9);
  assert.equal(profile.frameIntervalMs, 34);
  assert.equal(profile.lowPower, false);
});

test("reduces pixel budget and frame cadence on constrained phones", () => {
  const profile = getUniverseRenderProfile({ compact: true, devicePixelRatio: 2.75, deviceMemory: 4, hardwareConcurrency: 8 });
  assert.equal(profile.pixelRatio, 0.75);
  assert.equal(profile.frameIntervalMs, 40);
  assert.equal(profile.lowPower, true);
});

test("keeps a separate desktop ceiling", () => {
  const profile = getUniverseRenderProfile({ compact: false, devicePixelRatio: 2, deviceMemory: 2, hardwareConcurrency: 2 });
  assert.equal(profile.pixelRatio, 1.25);
  assert.equal(profile.frameIntervalMs, 24);
  assert.equal(profile.lowPower, false);
});

test("handles missing and invalid device hints", () => {
  const profile = getUniverseRenderProfile({ compact: true, devicePixelRatio: Number.NaN, deviceMemory: null, hardwareConcurrency: -1 });
  assert.equal(profile.pixelRatio, 0.9);
});

test("clamps a valid very-low device pixel ratio to the minimum safe value", () => {
  const profile = getUniverseRenderProfile({ compact: false, devicePixelRatio: 0.1 });
  assert.equal(profile.pixelRatio, 0.65);
  assert.ok(Number.isFinite(profile.frameIntervalMs));
});

test("invalid device pixel ratios fall back to a safe one-times scale", () => {
  for (const devicePixelRatio of [0, -2, Number.NaN]) {
    const profile = getUniverseRenderProfile({ compact: false, devicePixelRatio });
    assert.equal(profile.pixelRatio, 1);
    assert.ok(Number.isFinite(profile.frameIntervalMs));
  }
});

test("render profiles are immutable and deterministic for identical device hints", () => {
  const hints = { compact: true, devicePixelRatio: 1.5, deviceMemory: 4, hardwareConcurrency: 8 };
  const first = getUniverseRenderProfile(hints);
  const second = getUniverseRenderProfile(hints);
  assert.deepEqual(first, second);
  assert.ok(Object.isFrozen(first));
  assert.throws(() => { first.pixelRatio = 2; }, TypeError);
});
