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


test("universe resize keeps the adaptive GPU pixel-ratio ceiling", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../../components/aahana-universe-environment.jsx", import.meta.url), "utf8");
  assert.match(source, /renderer\\.setPixelRatio\\(renderProfile\\(\\)\\.pixelRatio\\)/);
  assert.doesNotMatch(source, /renderer\\.setPixelRatio\\(Math\\.min\\(window\\.devicePixelRatio/);
});
