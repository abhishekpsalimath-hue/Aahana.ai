import test from "node:test";
import assert from "node:assert/strict";
import { createCosmicDustField } from "./cosmic-dust-field.mjs";

test("creates deterministic dust geometry for a stable seed", () => {
  const first = createCosmicDustField({ count: 24, seed: 42 });
  const second = createCosmicDustField({ count: 24, seed: 42 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.sizes, second.sizes);
  assert.deepEqual(first.colors, second.colors);
});

test("returns matching typed-array dimensions for every particle", () => {
  const field = createCosmicDustField({ count: 37 });
  assert.equal(field.positions.length, 111);
  assert.equal(field.sizes.length, 37);
  assert.equal(field.colors.length, 111);
  assert.ok(field.positions instanceof Float32Array);
  assert.ok(field.sizes instanceof Float32Array);
  assert.ok(field.colors instanceof Float32Array);
});

test("bounds particle count and rejects invalid spatial hints safely", () => {
  const empty = createCosmicDustField({ count: -4, spread: Number.NaN, depth: Number.NaN });
  assert.equal(empty.positions.length, 0);
  const bounded = createCosmicDustField({ count: 5000, spread: 1000, depth: 20 });
  assert.equal(bounded.sizes.length, 3000);
  for (const value of bounded.positions) assert.ok(Number.isFinite(value));
  for (const value of bounded.sizes) assert.ok(value >= 0.45 && value <= 1.7);
});

test("keeps the dust palette in normalized linear RGB bounds", () => {
  const field = createCosmicDustField({ count: 100, seed: 7 });
  for (const value of field.colors) assert.ok(value >= 0 && value <= 1);
});
