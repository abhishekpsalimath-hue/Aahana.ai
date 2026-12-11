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
    "Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune",
    "Io", "Europa", "Ganymede", "Callisto", "Titan", "Triton", "Glacial ring world", "Glacial moon", "Volcanic lava world",
  ]) {
    const info = getUniverseObjectInfo(name);
    assert.ok(info.title.length > 0);
    assert.ok(info.category.length > 0);
    assert.ok(info.description.length > 20);
  }
});

test("unknown or malformed selections do not create invented object details", () => {
  assert.equal(getUniverseObjectInfo("Unknown object"), null);
  assert.equal(getUniverseObjectInfo(""), null);
  assert.equal(getUniverseObjectInfo(null), null);
});

test("real planets and artistic concepts are explicitly distinguished", () => {
  assert.equal(getUniverseObjectInfo("Earth").classification, "real-object");
  assert.equal(getUniverseObjectInfo("Saturn").classification, "real-object");
  assert.equal(getUniverseObjectInfo("Violet planet").classification, "fictional-concept");
  assert.equal(getUniverseObjectInfo("Volcanic lava world").classification, "fictional-concept");
  assert.equal(getUniverseObjectInfo("Spiral galaxy").classification, "scientific-illustration");
});
