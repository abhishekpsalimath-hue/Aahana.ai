import test from "node:test";
import assert from "node:assert/strict";
import { createAllSkyStarfieldData } from "./all-sky-starfield-data.mjs";

test("creates a full-sphere star catalog with bounded arrays", () => {
  const catalog = createAllSkyStarfieldData({ count: 120, radius: 60, seed: 7 });
  assert.equal(catalog.positions.length, 360);
  assert.equal(catalog.colors.length, 360);
  assert.equal(catalog.sizes.length, 120);
  for (let i = 0; i < 120; i += 1) {
    const x = catalog.positions[i * 3];
    const y = catalog.positions[i * 3 + 1];
    const z = catalog.positions[i * 3 + 2];
    const distance = Math.hypot(x, y, z);
    assert.ok(distance >= 59 && distance <= 61);
  }
});

test("is deterministic for the same seed and changes with a different seed", () => {
  const first = createAllSkyStarfieldData({ count: 24, seed: 19 });
  const second = createAllSkyStarfieldData({ count: 24, seed: 19 });
  const other = createAllSkyStarfieldData({ count: 24, seed: 20 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.notDeepEqual(first.positions, other.positions);
});

test("clamps invalid counts and radius safely", () => {
  const empty = createAllSkyStarfieldData({ count: -4 });
  assert.equal(empty.positions.length, 0);
  const bounded = createAllSkyStarfieldData({ count: 6000, radius: 900 });
  assert.equal(bounded.sizes.length, 5000);
  assert.ok(Math.hypot(bounded.positions[0], bounded.positions[1], bounded.positions[2]) <= 181);
});

test("covers all eight directional octants without a hemisphere gap", () => {
  const catalog = createAllSkyStarfieldData({ count: 1600, radius: 78, seed: 20261217 });
  const octants = new Array(8).fill(0);
  let north = 0;
  let south = 0;
  for (let index = 0; index < catalog.sizes.length; index += 1) {
    const offset = index * 3;
    const x = catalog.positions[offset];
    const y = catalog.positions[offset + 1];
    const z = catalog.positions[offset + 2];
    const octant = (x >= 0 ? 1 : 0) | (y >= 0 ? 2 : 0) | (z >= 0 ? 4 : 0);
    octants[octant] += 1;
    if (y >= 0) north += 1;
    else south += 1;
  }
  for (const count of octants) assert.ok(count >= 150 && count <= 250, `octant count out of range: ${count}`);
  assert.ok(Math.abs(north - south) <= 2);
});

test("distributes stars across every longitude sector in both hemispheres", () => {
  const catalog = createAllSkyStarfieldData({ count: 1800, radius: 78, seed: 161803 });
  const sectors = Array.from({ length: 2 }, () => new Array(12).fill(0));
  for (let index = 0; index < catalog.sizes.length; index += 1) {
    const offset = index * 3;
    const x = catalog.positions[offset];
    const y = catalog.positions[offset + 1];
    const z = catalog.positions[offset + 2];
    const longitude = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const sector = Math.min(11, Math.floor((longitude / (Math.PI * 2)) * 12));
    sectors[y >= 0 ? 0 : 1][sector] += 1;
  }
  for (const hemisphere of sectors) {
    for (const count of hemisphere) assert.ok(count >= 45 && count <= 110, `longitude sector count out of range: ${count}`);
  }
});
