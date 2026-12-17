import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildUniverseDiscoveryPrompt, getUniverseObjectInfo } from "./object-info.mjs";

const selectableObjects = [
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

test("supports numbered procedural stars without treating IDs as scientific catalogue names", () => {
  const info = getUniverseObjectInfo("Distant star #0760");
  assert.equal(info.title, "Distant star #0760");
  assert.equal(info.category, "Background star");
  assert.match(info.description, /visual selection ID/);
  assert.equal(getUniverseObjectInfo("Distant star #7600"), null);
  assert.equal(getUniverseObjectInfo("Distant star #ABCD"), null);
});

test("unknown or malformed selections do not create invented object details", () => {
  assert.equal(getUniverseObjectInfo("Unknown object"), null);
  assert.equal(getUniverseObjectInfo(""), null);
  assert.equal(getUniverseObjectInfo(null), null);
});

test("builds an evidence-aware prompt for Aahana from a selected discovery", () => {
  const prompt = buildUniverseDiscoveryPrompt("Black hole — event horizon");
  assert.match(prompt, /Black hole — event horizon/);
  assert.match(prompt, /beginner-friendly language/);
  assert.match(prompt, /Separate established scientific facts/);
  assert.match(prompt, /Do not invent measurements/);
  assert.equal(buildUniverseDiscoveryPrompt("Unknown object"), "");
});

test("every directly named scene object has a matching discovery entry", () => {
  const sceneUrl = new URL("../../components/aahana-universe-environment.jsx", import.meta.url);
  const sceneSource = readFileSync(sceneUrl, "utf8");
  const sceneNames = [...sceneSource.matchAll(/universeName\\s*=\\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.ok(sceneNames.length >= 20, "expected the interactive scene to expose its named objects");
  for (const name of new Set(sceneNames)) {
    assert.ok(getUniverseObjectInfo(name), `missing discovery entry for scene object: ${name}`);
  }
});
