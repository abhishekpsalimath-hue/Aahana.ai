import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getUniverseObjectInfo } from "./object-info.mjs";

test("returns discovery details for every selectable celestial object", () => {
  for (const name of [
    "Violet planet",
    "Fictional exoplanet moon",
    "Ocean planet",
    "Moon",
    "Azure gas giant",
    "Violet terrestrial world",
    "Outer moon",
    "Ice moon",
    "Spiral galaxy",
    "Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune",
    "Phobos", "Deimos", "Io", "Europa", "Ganymede", "Callisto", "Amalthea", "Thebe", "Adrastea", "Metis", "Mimas", "Enceladus", "Tethys", "Dione", "Rhea", "Janus", "Epimetheus", "Prometheus", "Pandora", "Pan", "Miranda", "Ariel", "Umbriel", "Titania", "Oberon", "Titan", "Naiad", "Thalassa", "Despina", "Galatea", "Larissa", "Proteus", "Hippocamp", "Triton", "Glacial ring world", "Glacial moon", "Volcanic lava world",
    "Binary system — golden companion", "Binary system — blue companion", "Blue giant star", "Red giant star",
    "Pulsar — rotating neutron star", "Quasar — active galactic nucleus", "Supernova remnant",
    "Galaxy cluster — spiral member", "Galaxy cluster — irregular member", "Galaxy cluster — barred member", "Galaxy cluster — dwarf member",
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
  assert.equal(getUniverseObjectInfo("Fictional exoplanet moon").classification, "fictional-concept");
  assert.equal(getUniverseObjectInfo("Saturn").classification, "real-object");
  assert.equal(getUniverseObjectInfo("Violet planet").classification, "fictional-concept");
  assert.equal(getUniverseObjectInfo("Volcanic lava world").classification, "fictional-concept");
  assert.equal(getUniverseObjectInfo("Spiral galaxy").classification, "scientific-illustration");
});

test("unreferenced stellar and deep-space objects are identified as illustrations", () => {
  for (const name of [
    "Binary system — golden companion",
    "Blue giant star",
    "Pulsar — rotating neutron star",
    "Quasar — active galactic nucleus",
    "Supernova remnant",
    "Galaxy cluster — spiral member",
  ]) {
    assert.equal(getUniverseObjectInfo(name).classification, "scientific-illustration");
  }
});

test("all named major moons are explicitly classified as real objects",()=>{
  for(const name of ["Moon","Phobos","Deimos","Io","Europa","Ganymede","Callisto","Mimas","Enceladus","Tethys","Dione","Rhea","Titan","Naiad","Thalassa","Despina","Galatea","Larissa","Proteus","Hippocamp","Miranda","Ariel","Umbriel","Titania","Oberon","Triton"]){
    assert.equal(getUniverseObjectInfo(name).classification,"real-object",name);
  }
});

test("fictional concepts and generic cosmic illustrations never appear as measured catalogue objects",()=>{
  for(const name of ["Violet planet","Ocean planet","Azure gas giant","Violet terrestrial world","Glacial ring world","Volcanic lava world","Fictional exoplanet moon"]){
    assert.equal(getUniverseObjectInfo(name).classification,"fictional-concept",name);
  }
  for(const name of ["Spiral galaxy","Elliptical galaxy","Barred spiral galaxy","Irregular galaxy","Blue giant star","Red giant star","Pulsar — rotating neutron star","Quasar — active galactic nucleus","Supernova remnant"]){
    assert.equal(getUniverseObjectInfo(name).classification,"scientific-illustration",name);
  }
});


test("celestial object metadata keys are unique", () => {
  const source = readFileSync(new URL("./object-info.mjs", import.meta.url), "utf8");
  const keys = [...source.matchAll(/^  ([A-Za-z][A-Za-z0-9]*): Object\\.freeze\\(/gm)].map((match) => match[1]);
  assert.equal(keys.length, new Set(keys).size, "object-info must not silently overwrite duplicate object keys");
});
