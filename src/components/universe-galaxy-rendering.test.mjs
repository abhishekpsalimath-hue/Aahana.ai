import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const environment = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");

test("polar-ring galaxy renders a luminous stellar core and layered ring structure", () => {
  const polarRingStart = environment.indexOf("// Polar-ring galaxy:");
  const polarRingEnd = environment.indexOf("\n            }", polarRingStart);
  assert.notEqual(polarRingStart, -1, "polar-ring shader branch must exist");
  assert.notEqual(polarRingEnd, -1, "polar-ring shader branch must close");
  const branch = environment.slice(polarRingStart, polarRingEnd);
  assert.match(branch, /mainRing/);
  assert.match(branch, /innerRing/);
  assert.match(branch, /farRing/);
  assert.match(branch, /stellarCore/);
  assert.match(branch, /bulge/);
  assert.doesNotMatch(branch, /vec3\(0\.0\)\s*;\s*color\s*=\s*vec3\(0\.0\)/);
});

test("polar-ring galaxy remains catalogued as a galaxy, not a planet or black hole", () => {
  assert.match(environment, /clusterGalaxyD\.userData\.universeName\s*=\s*"Galaxy cluster — polar-ring member"/);
  assert.doesNotMatch(environment, /clusterGalaxyD\.userData\.universeName\s*=\s*"(?:Planet|Black hole)/);
});
