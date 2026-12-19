import test from "node:test";
import assert from "node:assert/strict";
import { createGalaxyStellarDepthData } from "./galaxy-stellar-depth-data.mjs";

test("generates deterministic multi-arm galaxy samples", () => {
  const first = createGalaxyStellarDepthData({ count: 256, seed: 42 });
  const second = createGalaxyStellarDepthData({ count: 256, seed: 42 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.deepEqual(first.sizes, second.sizes);
  assert.deepEqual(first.opacities, second.opacities);
});

test("keeps stellar samples within a thin bounded disk", () => {
  const width = 14;
  const height = 9;
  const depth = 0.9;
  const data = createGalaxyStellarDepthData({ count: 500, width, height, depth, seed: 9 });
  assert.equal(data.positions.length, 1500);
  assert.equal(data.colors.length, 1500);
  assert.equal(data.sizes.length, 500);
  assert.equal(data.opacities.length, 500);
  for (let index = 0; index < 500; index += 1) {
    const offset = index * 3;
    const x = data.positions[offset] / (width * 0.5);
    const y = data.positions[offset + 1] / (height * 0.5);
    assert.ok(x * x + y * y <= 1.02);
    assert.ok(Math.abs(data.positions[offset + 2]) <= depth * 0.5);
    assert.ok(data.sizes[index] >= 0.045 && data.sizes[index] <= 0.165);
    assert.ok(data.opacities[index] >= 0.035 && data.opacities[index] <= 0.195);
    for (let channel = 0; channel < 3; channel += 1) {
      assert.ok(data.colors[offset + channel] >= 0 && data.colors[offset + channel] <= 1);
    }
  }
});

test("bounds counts and rejects invalid geometry dimensions safely", () => {
  assert.equal(createGalaxyStellarDepthData({ count: -1 }).sizes.length, 0);
  const bounded = createGalaxyStellarDepthData({ count: 9000, width: 900, height: 900, depth: 900, arms: 99 });
  assert.equal(bounded.sizes.length, 1600);
  for (let index = 0; index < bounded.sizes.length; index += 1) {
    const offset = index * 3;
    assert.ok(Math.abs(bounded.positions[offset]) <= 20);
    assert.ok(Math.abs(bounded.positions[offset + 1]) <= 15);
    assert.ok(Math.abs(bounded.positions[offset + 2]) <= 2);
  }
});
