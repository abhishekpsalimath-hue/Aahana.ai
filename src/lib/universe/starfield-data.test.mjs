import test from "node:test";
import assert from "node:assert/strict";
import { createStarfieldLayerData } from "./starfield-data.mjs";

test("creates repeatable star catalogs for the same seed", () => {
  const first = createStarfieldLayerData({ count: 128, seed: 91, depth: -30 });
  const second = createStarfieldLayerData({ count: 128, seed: 91, depth: -30 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.deepEqual(first.sizes, second.sizes);
});

test("returns correctly sized typed arrays and finite positions", () => {
  const field = createStarfieldLayerData({ count: 73, seed: 7 });
  assert.equal(field.positions.length, 219);
  assert.equal(field.colors.length, 219);
  assert.equal(field.sizes.length, 73);
  for (const value of field.positions) assert.ok(Number.isFinite(value));
});

test("keeps most stars faint while reserving larger sizes for rare bright stars", () => {
  const field = createStarfieldLayerData({ count: 1200, size: 1, seed: 123 });
  const faint = [...field.sizes].filter((value) => value < 0.9).length;
  const bright = [...field.sizes].filter((value) => value > 2.1).length;
  assert.ok(faint > 600);
  assert.ok(bright > 0 && bright < 120);
});

test("bounds counts, depth, spread, size and color values", () => {
  const empty = createStarfieldLayerData({ count: -2 });
  assert.equal(empty.sizes.length, 0);
  const bounded = createStarfieldLayerData({ count: 9000, depth: 20, spread: 900, size: 99 });
  assert.equal(bounded.sizes.length, 5000);
  for (let index = 0; index < bounded.positions.length; index += 3) {
    assert.ok(bounded.positions[index] <= 80 && bounded.positions[index] >= -80);
    assert.ok(bounded.positions[index + 2] <= -2);
  }
  for (const value of bounded.colors) assert.ok(value >= 0 && value <= 1);
  for (const value of bounded.sizes) assert.ok(value > 0 && value <= 8 * 2.35);
});

test("creates a deterministic spherical star field surrounding the observer", async () => {
  const { createSurroundingStarfieldData } = await import("./starfield-data.mjs");
  const first = createSurroundingStarfieldData({ count: 256, seed: 42 });
  const second = createSurroundingStarfieldData({ count: 256, seed: 42 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.deepEqual(first.sizes, second.sizes);
  assert.equal(first.positions.length, 768);
  for (let index = 0; index < first.positions.length; index += 3) {
    const radius = Math.hypot(first.positions[index], first.positions[index + 1], first.positions[index + 2]);
    assert.ok(radius >= first.innerRadius && radius <= first.outerRadius);
  }
});

test("bounds spherical star counts and keeps all star colors finite", async () => {
  const { createSurroundingStarfieldData } = await import("./starfield-data.mjs");
  const field = createSurroundingStarfieldData({ count: 9000, innerRadius: 1, outerRadius: 900 });
  assert.equal(field.sizes.length, 5000);
  assert.equal(field.innerRadius, 2);
  assert.equal(field.outerRadius, 220);
  for (const value of field.positions) assert.ok(Number.isFinite(value));
  for (const value of field.colors) assert.ok(value >= 0 && value <= 1);
});
