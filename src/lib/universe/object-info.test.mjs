import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getUniverseObjectInfo } from "./object-info.mjs";

const selectableObjects = [
  "Violet emission nebula", "Blue filamentary nebula", "Crimson pillar nebula",
  "Rose shell nebula", "Azure molecular cloud",
  "Violet planet", "Ocean planet", "Moon", "Azure gas giant",
  "Violet terrestrial world", "Outer moon", "Ice moon",
  "Glacial ring world", "Volcanic lava world", "Glacial moon",
  "Spiral galaxy", "Elliptical galaxy", "Barred spiral galaxy", "Irregular galaxy",
  "Galaxy cluster — spiral member", "Galaxy cluster — irregular member",
  "Galaxy cluster — elliptical member", "Galaxy cluster — polar-ring member",
  "Binary system — golden companion", "Binary system — blue companion",
  "Blue giant star", "Red giant star", "Pulsar", "Pulsar — rotating neutron star",
  "Pulsar — north relativistic beam", "Pulsar — south relativistic beam",
  "Quasar — active galactic nucleus", "Quasar — accretion disk",
  "Quasar — north relativistic jet", "Quasar — south relativistic jet",
  "Supernova remnant", "Supernova — expanding remnant shell", "Supernova — shock-front ring",
  "Black hole — event horizon", "Black hole — outer accretion disk",
  "Black hole — inner accretion disk", "Black hole — gravitational lensing halo",
  "Amber desert planet", "Remote system moon", "Turquoise ocean world", "Remote system star",
];

test("returns grounded discovery details for every named selectable celestial object", () => {
  for (const name of selectableObjects) {
    const info = getUniverseObjectInfo(name);
    assert.equal(info.title, name, `missing title for ${name}`);
    assert.ok(info.category.length > 0, `missing category for ${name}`);
    assert.ok(info.description.length > 20, `missing description for ${name}`);
  }
});

test("every literal scene selection label has a Discovery entry", () => {
  const scenePath = new URL("../../components/aahana-universe-environment.jsx", import.meta.url);
  const scene = readFileSync(scenePath, "utf8");
  const assignedNames = [...scene.matchAll(/userData\.universeName\s*=\s*["']([^"']+)["']/g)]
    .map((match) => match[1]);
  const fallbackNames = [...scene.matchAll(/\[[A-Za-z_$][\w$]*,\s*["']([^"']+)["']\]/g)]
    .map((match) => match[1]);
  const nebulaNameBlock = scene.match(/const nebulaNames = \\[([\\s\\S]*?)\\];/);
  assert.ok(nebulaNameBlock, "scene should declare selectable nebula labels");
  const nebulaNames = [...nebulaNameBlock[1].matchAll(/["']([^"']+)["']/g)].map((match) => match[1]);
  const sceneNames = [...new Set([...assignedNames, ...fallbackNames, ...nebulaNames])];
  assert.ok(sceneNames.length >= 20, "scene label scan should cover the selectable catalogue");
  for (const name of sceneNames) {
    assert.ok(getUniverseObjectInfo(name), `scene selection has no Discovery entry: ${name}`);
  }
});

test("supports numbered procedural stars without treating IDs as scientific catalogue names", () => {
  for (const index of [1, 760, 1500]) {
    const name = `Distant star #${String(index).padStart(4, "0")}`;
    const info = getUniverseObjectInfo(name);
    assert.equal(info.title, name);
    assert.equal(info.category, "Background star");
    assert.match(info.description, /visual selection ID/);
  }
  assert.equal(getUniverseObjectInfo("Distant star #0000"), null);
  assert.equal(getUniverseObjectInfo("Distant star #1501"), null);
  assert.equal(getUniverseObjectInfo("Distant star #7600"), null);
  assert.equal(getUniverseObjectInfo("Distant star #ABCD"), null);
});

test("unknown or malformed selections do not create invented object details", () => {
  assert.equal(getUniverseObjectInfo("Unknown object"), null);
  assert.equal(getUniverseObjectInfo(""), null);
  assert.equal(getUniverseObjectInfo(null), null);
});
