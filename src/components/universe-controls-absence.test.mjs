import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../app/assistant-workspace.jsx", import.meta.url), "utf8");
const environment = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("Assistant Universe does not render zoom, reset, or floating control UI", () => {
  assert.doesNotMatch(workspace, /aahana-universe-controls|aahana-universe-control|Zoom in|Zoom out|Reset view/i);
  assert.doesNotMatch(styles, /\.aahana-universe-controls|\.aahana-universe-selection/);
});

test("Universe renderer has no obsolete zoom or reset event listener", () => {
  assert.doesNotMatch(environment, /aahana-universe-control|zoomIn|zoomOut|detail === "reset"/);
});

test("welcome slogan remains above the composer and dismisses after five seconds", () => {
  assert.match(workspace, /setTimeout\(\(\) => setShowWelcomeNudge\(false\), 5000\)/);
  assert.match(workspace, /!messages\.length && showWelcomeNudge[\s\S]*?Good ideas start somewhere/);
  assert.ok(workspace.indexOf("welcome-prompt-toast") < workspace.indexOf('<form className="composer"'));
});

test("Assistant astronaut companion remains mounted", () => {
  assert.match(workspace, /<AstronautCompanion variant="assistant"/);
});


test("Planet A uses the shared layered 3D ring system instead of a flat billboard ring", () => {
  assert.match(environment, /const ringsA = makeRingSystem\(planetA, 1\.48, 2\.05/);
  assert.match(environment, /const outerBand = new THREE\.Mesh/);
  assert.match(environment, /group\.rotation\.set\(tilt, \.18, -\.28\)/);
  assert.match(environment, /ringsA\.rotation\.y = Math\.sin/);
  assert.doesNotMatch(environment, /planetRing/);
});

test("Planet A ring geometry keeps an oblique portrait-friendly angle and visible surface lighting", () => {
  assert.match(environment, /makeRingSystem\(planetA, 1\.48, 2\.05, 0xb69bdf, \.22, \.78\)/);
  assert.match(environment, /planetA\.material\.emissiveIntensity =?\.?14/);
});
