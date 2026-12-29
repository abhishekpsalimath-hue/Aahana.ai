import test from "node:test";
import assert from "node:assert/strict";
import { createUniverseStarCatalogData, MAX_UNIVERSE_STARS } from "./star-catalog-generation.mjs";

test("defaults to the one-million-star target", () => {
  assert.equal(MAX_UNIVERSE_STARS, 1_000_000);
});

test("generates deterministic full-sphere position, colour and size buffers", () => {
  const first = createUniverseStarCatalogData({ count: 256, seed: 42 });
  const second = createUniverseStarCatalogData({ count: 256, seed: 42 });
  assert.equal(first.target, 256);
  assert.equal(first.positions.length, 768);
  assert.equal(first.colors.length, 768);
  assert.equal(first.sizes.length, 256);
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.deepEqual(first.sizes, second.sizes);
  for (let index = 0; index < first.target; index += 1) {
    const offset = index * 3;
    const distance = Math.hypot(
      first.positions[offset],
      first.positions[offset + 1],
      first.positions[offset + 2],
    );
    assert.ok(distance >= 78 * 0.985 - 0.001);
    assert.ok(distance <= 78 * 1.015 + 0.001);
    assert.ok(first.sizes[index] >= 0.45 && first.sizes[index] < 2.25);
  }
});

test("clamps invalid and oversized requests to safe bounds", () => {
  assert.equal(createUniverseStarCatalogData({ count: 0 }).target, 1);
  assert.equal(createUniverseStarCatalogData({ count: 1_500_000 }).target, MAX_UNIVERSE_STARS);
  assert.equal(createUniverseStarCatalogData({ count: Number.NaN }).target, MAX_UNIVERSE_STARS);
});

test("allocates exactly one million stars for the production catalogue target", () => {
  const catalog = createUniverseStarCatalogData();
  assert.equal(catalog.target, 1_000_000);
  assert.equal(catalog.positions.length, 3_000_000);
  assert.equal(catalog.colors.length, 3_000_000);
  assert.equal(catalog.sizes.length, 1_000_000);
});
