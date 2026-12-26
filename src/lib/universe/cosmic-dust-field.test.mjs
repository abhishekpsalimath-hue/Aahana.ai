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

test("samples a bounded 3D ellipsoid with meaningful extent on every axis", () => {
  const spread = 72;
  const depth = -30;
  const field = createCosmicDustField({ count: 3000, seed: 20261226, spread, depth });
  const rx = spread / 2;
  const ry = spread * 0.26;
  const rz = spread * 0.36;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < field.sizes.length; i += 1) {
    const x = field.positions[i * 3];
    const y = field.positions[i * 3 + 1];
    const z = field.positions[i * 3 + 2] - depth;
    const normalizedRadius = (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2;
    assert.ok(normalizedRadius <= 1.00001);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }

  assert.ok(minX < -rx * 0.8 && maxX > rx * 0.8);
  assert.ok(minY < -ry * 0.8 && maxY > ry * 0.8);
  assert.ok(minZ < -rz * 0.8 && maxZ > rz * 0.8);
});

test("keeps all points within the configured count and depth bounds", () => {
  const field = createCosmicDustField({ count: 3000, spread: 120, depth: -90 });
  for (let i = 0; i < field.sizes.length; i += 1) {
    const x = field.positions[i * 3];
    const y = field.positions[i * 3 + 1];
    const z = field.positions[i * 3 + 2] + 90;
    const radius = (x / 60) ** 2 + (y / 31.2) ** 2 + (z / 43.2) ** 2;
    assert.ok(radius <= 1.00001);
    assert.ok(field.positions[i * 3 + 2] >= -133.2);
    assert.ok(field.positions[i * 3 + 2] <= -46.8);
  }
});


test("approximates uniform volume density and isotropic axis moments", () => {
  const spread = 72;
  const field = createCosmicDustField({ count: 3000, seed: 20261226, spread, depth: -30 });
  const radii = [spread / 2, spread * 0.26, spread * 0.36];
  const meanSquared = [0, 0, 0];
  let meanRadiusCubed = 0;

  for (let i = 0; i < field.sizes.length; i += 1) {
    const x = field.positions[i * 3] / radii[0];
    const y = field.positions[i * 3 + 1] / radii[1];
    const z = (field.positions[i * 3 + 2] + 30) / radii[2];
    const radiusSquared = x * x + y * y + z * z;
    meanSquared[0] += x * x;
    meanSquared[1] += y * y;
    meanSquared[2] += z * z;
    meanRadiusCubed += Math.pow(Math.sqrt(radiusSquared), 3);
  }

  for (const moment of meanSquared) {
    assert.ok(Math.abs(moment / field.sizes.length - 0.2) < 0.015);
  }
  assert.ok(Math.abs(meanRadiusCubed / field.sizes.length - 0.5) < 0.015);
});
