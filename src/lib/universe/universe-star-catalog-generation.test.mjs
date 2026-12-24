import test from "node:test";
import assert from "node:assert/strict";
import { generateUniverseStarCatalog, MAX_UNIVERSE_STAR_COUNT } from "./universe-star-catalog-generation.mjs";

test("generates the one-million-star canonical catalogue with aligned typed arrays", () => {
  assert.equal(MAX_UNIVERSE_STAR_COUNT, 1_000_000);
  const catalog = generateUniverseStarCatalog({ count: 128, seed: 7 });
  assert.equal(catalog.target, 128);
  assert.equal(catalog.positions.length, 384);
  assert.equal(catalog.colors.length, 384);
  assert.equal(catalog.sizes.length, 128);
});

test("catalogue generation is deterministic for the same seed", () => {
  const first = generateUniverseStarCatalog({ count: 32, seed: 41 });
  const second = generateUniverseStarCatalog({ count: 32, seed: 41 });
  assert.deepEqual(first.positions, second.positions);
  assert.deepEqual(first.colors, second.colors);
  assert.deepEqual(first.sizes, second.sizes);
});

test("catalogue clamps requests to the supported million-star ceiling", () => {
  const catalog = generateUniverseStarCatalog({ count: 1_500_000 });
  assert.equal(catalog.target, MAX_UNIVERSE_STAR_COUNT);
  assert.equal(catalog.positions.length, MAX_UNIVERSE_STAR_COUNT * 3);
});
