import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("./bii-companion.jsx", import.meta.url), "utf8");
const artwork = readFileSync(new URL("./bii-three-d-artwork.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("./bii-companion.module.css", import.meta.url), "utf8");
const lifecycle = readFileSync(new URL("./bii-renderer-lifecycle.mjs", import.meta.url), "utf8");

test("Bii remains a recognisable bee with a focused companion surface", () => {
  assert.match(component, /aria-label="Bii AI companion"/);
  assert.match(component, /BiiThreeDArtwork/);
  assert.doesNotMatch(component, /Agent tasks|href="\/agent"/);
});

test("Bii design preserves soft facial features and all six legs in fallback artwork", () => {
  assert.match(component, /aria-label="Bii, Aahana's bee companion"/);
  assert.match(component, /<path d="M88 146/);
  assert.match(component, /<path d="M137 145/);
});

test("3D bee uses translucent veined wings and soft character materials", () => {
  assert.match(artwork, /const veinMaterial/);
  assert.match(artwork, /opacity: 0\.52/);
  assert.match(artwork, /roughness: 0\.4, metalness: 0\.015/);
  assert.match(artwork, /tapered honey abdomen/);
});

test("3D front and rear wings use independent pivots with a restrained phase lag", () => {
  assert.match(artwork, /const forePivot = new THREE\.Group\(\)/);
  assert.match(artwork, /const rearPivot = new THREE\.Group\(\)/);
  assert.match(artwork, /frame \* Math\.max\(1, pose\.wingSpeed\) - 0\.42/);
  assert.match(artwork, /rearPivot\.rotation\.x = -side \* \(rearFlap \* 0\.09 \+ pose\.wingPitch \* 0\.5\)/);
});

test("SVG fallback mirrors the four-wing silhouette and blink cadence of the 3D bee", () => {
  assert.match(component, /<ellipse cx="78" cy="69" rx="15" ry="27"/);
  assert.match(component, /<ellipse cx="142" cy="68" rx="15" ry="26"/);
  assert.match(styles, /animation:bii-blink 4\.8s ease-in-out infinite/);
  assert.match(artwork, /const blinkPhase = frame % 4\.8/);
});

test("Bii compact artwork remains visible and supports reduced motion", () => {
  assert.match(styles, /width:clamp\(112px,35vw,136px\);height:clamp\(112px,35vw,136px\)/);
  assert.match(styles, /\.compact \.character\{width:clamp\(104px,31vw,120px\);height:clamp\(104px,31vw,120px\)\}/);
  assert.match(styles, /width:min\(150px,42vw\);height:min\(140px,39vw\)/);
  assert.match(styles, /\.reducedMotion \*\{animation:none!important/);
});

test("3D renderer limits redraw cadence and keeps SVG fallback on context loss", () => {
  assert.match(artwork, /shouldRenderBiiFrame\(timestamp, lastFrameAt\)/);
  assert.match(lifecycle, /BII_RENDER_FPS = 30/);
  assert.match(lifecycle, /BII_RENDER_FRAME_INTERVAL_MS = 1000 \/ BII_RENDER_FPS/);
  assert.match(artwork, /lost context intentionally falls back to the static SVG/);
  assert.match(artwork, /disposeResources\(\);/);\n  assert.match(artwork, /setWebglFailed\(true\);/);
});


test("3D wings use tapered sculpted membranes with raised rims and branching veins", () => {
  assert.match(artwork, /const createWingGeometry = \(width, length, tipOffset = 0\)/);
  assert.match(artwork, /new THREE\.ExtrudeGeometry\(shape, \{ depth: 0\.012, bevelEnabled: true/);
  assert.match(artwork, /const foreWingGeometry = createWingGeometry\(0\.42, 0\.62, 0\.035\)/);
  assert.match(artwork, /const rearWingGeometry = createWingGeometry\(0\.31, 0\.42, -0\.015\)/);
  assert.match(artwork, /forePivot\.rotation\.y = side \* \(0\.035 \+ pose\.wingPitch \* 0\.65\)/);
  assert.match(component, /M101 47 Q91 52 86 63/);
  assert.match(component, /M140 65 Q147 72 147 79/);
});

test("3D legs fan into six distinct frontal silhouettes at compact sizes", () => {
  assert.match(artwork, /Six fine legs fan into distinct front-view silhouettes/);
  assert.match(artwork, /const spread = 0\.045 \+ index \* 0\.018/);
  assert.match(artwork, /x \+ 0\.19 \+ side \* spread \* 1\.35/);
});
