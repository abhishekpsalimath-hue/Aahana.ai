import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseObjectInfo } from "./object-info.mjs";

test("returns discovery details for every selectable celestial object", () => {
  for (const name of [
    "Violet planet",
    "Ocean planet",
    "Moon",
    "Azure gas giant",
    "Violet terrestrial world",
    "Outer moon",
    "Ice moon",
    "Spiral galaxy",
  ]) {
    const info = getUniverseObjectInfo(name);
    assert.equal(info.title, name);
    assert.ok(info.category.length > 0);
    assert.ok(info.description.length > 20);
  }
});

test("unknown or malformed selections do not create invented object details", () => {
  assert.equal(getUniverseObjectInfo("Unknown object"), null);
  assert.equal(getUniverseObjectInfo(""), null);
  assert.equal(getUniverseObjectInfo(null), null);
});
