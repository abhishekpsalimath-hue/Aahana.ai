import test from "node:test";
import assert from "node:assert/strict";
import { createNebulaVolumeData } from "./nebula-volume-data.mjs";

test("creates deterministic 3D nebula samples for a stable seed", () => {
  const first = createNebulaVolumeData({ count: 240, seed: 19 });
  const second = createNebulaVolumeData({ count: 240, seed: 19 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.deepEqual(first.sizes, second.sizes);
  assert.deepEqual(first.opacities, second.opacities);
});

test("keeps every sample inside the requested ellipsoid volume", () => {
  const width = 18;
  const height = 10;
  const depth = 6;
  const volume = createNebulaVolumeData({ count: 600, width, height, depth, seed: 31 });
  assert.equal(volume.positions.length, 1800);
  assert.equal(volume.colors.length, 1800);
  assert.equal(volume.sizes.length, 600);
  assert.equal(volume.opacities.length, 600);
  for (let index = 0; index < 600; index += 1) {
    const offset = index * 3;
    const x = volume.positions[offset] / (width * 0.5);
    const y = volume.positions[offset + 1] / (height * 0.5);
    const z = volume.positions[offset + 2] / (depth * 0.5);
    assert.ok(x * x + y * y + z * z <= 1.0001);
    assert.ok(volume.sizes[index] >= 0.055 && volume.sizes[index] <= 0.215);
    assert.ok(volume.opacities[index] >= 0.035 && volume.opacities[index] <= 0.235);
  }
});

test("bounds unsafe counts and dimensions", () => {
  const empty = createNebulaVolumeData({ count: -3 });
  assert.equal(empty.sizes.length, 0);
  const bounded = createNebulaVolumeData({ count: 5000, width: 900, height: 900, depth: 900 });
  assert.equal(bounded.sizes.length, 2400);
  for (let index = 0; index < bounded.sizes.length; index += 1) {
    const offset = index * 3;
    assert.ok(Math.abs(bounded.positions[offset]) <= 20);
    assert.ok(Math.abs(bounded.positions[offset + 1]) <= 15);
    assert.ok(Math.abs(bounded.positions[offset + 2]) <= 9);
    for (let channel = 0; channel < 3; channel += 1) {
      assert.ok(bounded.colors[offset + channel] >= 0 && bounded.colors[offset + channel] <= 1);
    }
  }
});
