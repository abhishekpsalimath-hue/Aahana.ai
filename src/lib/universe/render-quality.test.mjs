import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseRenderProfile } from "./render-quality.mjs";

test("caps high-DPI standard mobile rendering and retains 180k stars", () => {
  const profile = getUniverseRenderProfile({ compact: true, devicePixelRatio: 3, deviceMemory: 8, hardwareConcurrency: 8 });
  assert.equal(profile.pixelRatio, 0.9);
  assert.equal(profile.frameIntervalMs, 34);
  assert.equal(profile.lowPower, false);
  assert.equal(profile.starCount, 180_000);
});

test("reduces pixel and star budgets on constrained phones", () => {
  const profile = getUniverseRenderProfile({ compact: true, devicePixelRatio: 2.75, deviceMemory: 4, hardwareConcurrency: 8 });
  assert.equal(profile.pixelRatio, 0.75);
  assert.equal(profile.frameIntervalMs, 40);
  assert.equal(profile.lowPower, true);
  assert.equal(profile.starCount, 80_000);
});

test("keeps the full million-star target on desktop", () => {
  const profile = getUniverseRenderProfile({ compact: false, devicePixelRatio: 2, deviceMemory: 2, hardwareConcurrency: 2 });
  assert.equal(profile.pixelRatio, 1.25);
  assert.equal(profile.frameIntervalMs, 24);
  assert.equal(profile.lowPower, false);
  assert.equal(profile.starCount, 1_000_000);
});

test("handles missing and invalid device hints safely", () => {
  const profile = getUniverseRenderProfile({ compact: true, devicePixelRatio: Number.NaN, deviceMemory: null, hardwareConcurrency: -1 });
  assert.equal(profile.pixelRatio, 0.9);
  assert.equal(profile.starCount, 180_000);
});
