import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scene = await readFile(new URL("../../components/aahana-universe-environment.jsx", import.meta.url), "utf8");
const missions = await readFile(new URL("./real-mission-layer.mjs", import.meta.url), "utf8");
const login = await readFile(new URL("../../app/login/page.jsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");

test("universe scene keeps stars at multiple depths with individual scale and twinkle", () => {
  assert.match(scene, /addStarLayer\(compact\?1050:2300/);
  assert.match(scene, /addStarLayer\(compact\?650:1450/);
  assert.match(scene, /addStarLayer\(compact\?300:750/);
  assert.match(scene, /vTwinkle/);
});

test("fine interstellar dust is independently rendered at adaptive density", () => {
  assert.match(scene, /const dustCount = compact \? 1250 : 3400/);
  assert.match(scene, /const interstellarDust=new THREE\.Points/);
  assert.match(scene, /dustMaterial\.uniforms\.uTime\.value = elapsed/);
});

test("black hole includes an event horizon, photon ring and animated accretion disk", () => {
  assert.match(scene, /eventHorizon/);
  assert.match(scene, /photonRing/);
  assert.match(scene, /new THREE\.RingGeometry\(1\.28,3\.18/);
  assert.match(scene, /diskMaterial\.uniforms\.uTime\.value = elapsed/);
  assert.match(scene, /eventHorizon\.userData\.universeName="Black hole"/);
});

test("planet surfaces use procedural cloud, terrain and crater textures", () => {
  assert.match(scene, /const makeSurfaceTexture=/);
  assert.match(scene, /new THREE\.CanvasTexture\(canvas\)/);
  assert.match(scene, /crater\.addColorStop/);
  assert.match(scene, /bumpMap:texture/);
});

test("planetary detail includes an instanced asteroid belt and a moving comet", () => {
  assert.match(scene, /new THREE\.InstancedMesh/);
  assert.match(scene, /const asteroidCount = compact \? 110 : 260/);
  assert.match(scene, /const cometCurve = new THREE\.CatmullRomCurve3/);
  assert.match(scene, /comet\.position\.set\(/);
});

test("scene respects reduced motion, pauses when hidden and disposes GPU resources", () => {
  assert.match(scene, /if \(!reducedMotion\)/);
  assert.match(scene, /document\.hidden/);
  assert.match(scene, /scene\.traverse\(\(object\) =>/);
  assert.match(scene, /renderer\.dispose\(\)/);
});

test("WebGL context loss restores the CSS universe and GPU textures are disposed", () => {
  assert.match(scene, /webglcontextlost/);
  assert.match(scene, /universe-webgl-fallback/);
  assert.match(scene, /value\?\.isTexture/);
  assert.match(scene, /textures\.forEach\(\(texture\) => texture\.dispose\(\)\)/);
});

test("sign-in uses the same live universe scene with a CSS fallback", () => {
  assert.match(login, /import AahanaUniverseEnvironment from/);
  assert.match(login, /<AahanaUniverseEnvironment \/>/);
  assert.match(styles, /auth-universe\.universe-webgl-active/);
});


test("Core Assistant universe integrates real space mission vignettes", () => {
  assert.match(scene, /buildRealMissionLayer/);
  assert.match(scene, /missionLayer\.update\(delta, reducedMotion\)/);
  assert.match(scene, /missionLayer\.dispose\(\)/);
  for (const mission of ["jwst", "euclid", "spherex", "orion", "juice", "parker", "didymos", "dimorphos", "dart", "lucy", "s2", "m87", "sgr-a"]) {
    assert.match(missions, new RegExp(`"${mission}"`));
  }
});

test("mission facts distinguish scientific observations from schematic placement", () => {
  assert.match(missions, /not live ephemerides/);
  assert.match(missions, /planned to enter orbit around Ganymede/);
  assert.match(missions, /not a claim that Orion is currently orbiting the Moon/);
  assert.match(missions, /first image of M87\* in 2019/);
  assert.match(missions, /first image of Sagittarius A\* in 2022/);
});

test("cosmic composition and dark-sector layers are represented without overstating certainty", () => {
  assert.match(missions, /pct: 5/);
  assert.match(missions, /pct: 27/);
  assert.match(missions, /pct: 68/);
  assert.match(missions, /physical nature remains unknown/);
  assert.match(missions, /aahana-universe-layer/);
});

test("mission selection exposes a factual detail event without breaking existing selection listeners", () => {
  assert.match(scene, /aahana-universe-selection-detail/);
  assert.match(missions, /universeFact/);
  assert.match(missions, /universeId/);
  assert.match(scene, /missionLayer\.selectables/);
});

test("dark matter and dark energy have explicit focus-layer hooks", () => {
  assert.match(scene, /cosmicWeb, compact/);
  assert.match(missions, /darkMatter \? \(child\.isPoints \? 0\.9 : 0\.42\)/);
  assert.match(missions, /shellMaterial\.opacity = darkEnergy \? 0\.13 : 0\.035/);
  assert.match(missions, /Parker Solar Probe/);
  assert.match(missions, /DART impact replay/);
});


test("Core Assistant universe exposes accessible dark-sector controls and cosmic composition", () => {
  assert.match(scene, /aahana-universe-controls--assistant/);
  assert.match(scene, /createPortal\(/);
  assert.match(scene, /closest\("\.space-background"\)/);
  assert.match(scene, /aria-pressed=\{darkMatterEnabled\}/);
  assert.match(scene, /aria-pressed=\{darkEnergyEnabled\}/);
  assert.match(scene, /COSMIC_BUDGET\.map/);
  assert.match(scene, /aahana-universe-selection-detail/);
  assert.match(styles, /\.aahana-universe-controls--assistant\\{position:fixed/);
  assert.match(styles, /aahana-budget-dark-matter/);
  assert.match(styles, /aahana-budget-dark-energy/);
});
