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

test("clamps invalid and extreme pixel ratios to safe render bounds", () => {
  assert.equal(getUniverseRenderProfile({ compact: true, devicePixelRatio: 0.1 }).pixelRatio, 0.65);
  assert.equal(getUniverseRenderProfile({ compact: true, devicePixelRatio: 12 }).pixelRatio, 0.9);
  assert.equal(getUniverseRenderProfile({ compact: false, devicePixelRatio: 12 }).pixelRatio, 1.25);
});

test("treats invalid device hints as unknown rather than low-power evidence", () => {
  const profile = getUniverseRenderProfile({
    compact: true,
    devicePixelRatio: 2,
    deviceMemory: Number.POSITIVE_INFINITY,
    hardwareConcurrency: Number.NaN,
  });
  assert.equal(profile.lowPower, false);
  assert.equal(profile.pixelRatio, 0.9);
  assert.equal(profile.frameIntervalMs, 34);
});

test("returns an immutable render profile", () => {
  const profile = getUniverseRenderProfile({ compact: true });
  assert.equal(Object.isFrozen(profile), true);
});

test("treats absent or non-object options as safe defaults", () => {
  for (const options of [null, undefined, false, 0, "compact"]) {
    const profile = getUniverseRenderProfile(options);
    assert.deepEqual(profile, {
      lowPower: false,
      pixelRatio: 1,
      frameIntervalMs: 24,
    });
    assert.equal(Object.isFrozen(profile), true);
  }
});

test("does not infer compact mode from truthy non-boolean hints", () => {
  const profile = getUniverseRenderProfile({
    compact: "true",
    devicePixelRatio: 3,
    deviceMemory: 2,
    hardwareConcurrency: 2,
  });
  assert.deepEqual(profile, {
    lowPower: false,
    pixelRatio: 1.25,
    frameIntervalMs: 24,
  });
});


test("honors the browser data-saver preference on compact devices", () => {
  const profile = getUniverseRenderProfile({
    compact: true,
    devicePixelRatio: 2.5,
    deviceMemory: 8,
    hardwareConcurrency: 8,
    saveData: true,
  });
  assert.equal(profile.lowPower, true);
  assert.equal(profile.pixelRatio, 0.75);
  assert.equal(profile.frameIntervalMs, 40);
});

test("does not apply the compact low-power tier to desktop data-saver sessions", () => {
  const profile = getUniverseRenderProfile({
    compact: false,
    devicePixelRatio: 2,
    saveData: true,
  });
  assert.equal(profile.lowPower, false);
  assert.equal(profile.pixelRatio, 1.25);
});
