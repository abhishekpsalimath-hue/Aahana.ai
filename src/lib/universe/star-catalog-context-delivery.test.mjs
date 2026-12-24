import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createUniverseStarCatalogDelivery } from "./star-catalog-context-delivery.mjs";

const scene = await readFile(new URL("../../components/universe-scene.jsx", import.meta.url), "utf8");

test("holds a completed catalogue while WebGL is lost and delivers it once after restore", () => {
  const delivery = createUniverseStarCatalogDelivery();
  const catalog = { target: 1_000_000, positions: new Float32Array([1, 2, 3]) };

  assert.equal(delivery.receive(catalog, false), null);
  assert.equal(delivery.restore(), catalog);
  assert.equal(delivery.restore(), null);
});

test("delivers immediately when the WebGL context is available", () => {
  const delivery = createUniverseStarCatalogDelivery();
  const catalog = { target: 1_000_000 };

  assert.equal(delivery.receive(catalog, true), catalog);
  assert.equal(delivery.restore(), null);
});

test("does not deliver duplicate completions or results after disposal", () => {
  const delivery = createUniverseStarCatalogDelivery();
  const first = { target: 1_000_000 };
  const duplicate = { target: 1_000_000 };

  assert.equal(delivery.receive(first, true), first);
  assert.equal(delivery.receive(duplicate, true), null);

  const pending = createUniverseStarCatalogDelivery();
  pending.receive(first, false);
  pending.dispose();
  assert.equal(pending.restore(), null);
});

test("Universe scene applies deferred catalogue data after WebGL context restoration", () => {
  assert.match(scene, /starCatalogDelivery\.receive\(catalog, contextAvailable\)/);
  assert.match(scene, /starCatalogDelivery\.restore\(\)/);
  assert.match(scene, /const onContextRestored = \(\) => \{[\s\S]*?contextAvailable = true;[\s\S]*?starCatalogDelivery\.restore\(\)/);
});
