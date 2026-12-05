import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scene = await readFile(new URL("../../components/aahana-universe-environment.jsx", import.meta.url), "utf8");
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
  assert.match(styles, /auth-universe:has\(\.aahana-universe-canvas\)/);
});
