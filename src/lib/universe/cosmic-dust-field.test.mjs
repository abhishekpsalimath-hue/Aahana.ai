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

test("distributes dust through a bounded three-dimensional ellipsoid", () => {
  const spread = 78;
  const depth = -31;
  const field = createCosmicDustField({ count: 1200, seed: 20261223, spread, depth });
  const radii = [spread * 0.5, spread * 0.26, spread * 0.36];
  let positiveX = false;
  let negativeX = false;
  let positiveY = false;
  let negativeY = false;
  let positiveZ = false;
  let negativeZ = false;
  let verticalDepth = 0;

  for (let index = 0; index < field.sizes.length; index += 1) {
    const offset = index * 3;
    const x = field.positions[offset] / radii[0];
    const y = field.positions[offset + 1] / radii[1];
    const z = (field.positions[offset + 2] - depth) / radii[2];
    const normalizedRadius = Math.hypot(x, y, z);
    assert.ok(normalizedRadius <= 1.00001, "dust must remain inside its ellipsoid");
    assert.ok(normalizedRadius > 0, "dust points must occupy the volume");
    positiveX ||= x > 0.2;
    negativeX ||= x < -0.2;
    positiveY ||= y > 0.2;
    negativeY ||= y < -0.2;
    positiveZ ||= z > 0.2;
    negativeZ ||= z < -0.2;
    if (Math.abs(y) > 0.7) verticalDepth += 1;
  }

  assert.equal(positiveX && negativeX && positiveY && negativeY && positiveZ && negativeZ, true);
  assert.ok(verticalDepth > 20, "dust should visibly occupy depth above and below the equatorial plane");
});

test("keeps the 3D volume deterministic across identical seeds", () => {
  const options = { count: 256, seed: 99173, spread: 64, depth: -24 };
  const first = createCosmicDustField(options);
  const second = createCosmicDustField(options);
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.sizes, second.sizes);
  assert.deepEqual(first.colors, second.colors);
});

test("keeps the dust palette in normalized linear RGB bounds", () => {
  const field = createCosmicDustField({ count: 100, seed: 7 });
  for (const value of field.colors) assert.ok(value >= 0 && value <= 1);
});
