import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");
const styleThresholds = [...source.matchAll(/else if\(uSurfaceStyle<([0-9.]+)\)\{/g)]
  .map((match) => Number(match[1]));

test("planet surface shader has strictly increasing, non-overlapping style thresholds", () => {
  assert.deepEqual(styleThresholds, [1.5, 2.5, 3.5, 4.5, 6.5, 7, 8.5]);
  assert.ok(styleThresholds.every((threshold, index) => index === 0 || threshold > styleThresholds[index - 1]));
});

function configuredStyle(planetName) {
  const pattern = "const " + planetName + "\\s*=\\s*makePlanet\\([^,]+,\\s*[^,]+,\\s*([0-9.]+),";
  const match = source.match(new RegExp(pattern));
  assert.ok(match, "missing makePlanet configuration for " + planetName);
  return Number(match[1]);
}

function shaderBranchFor(style) {
  if (style < 0.5) return "purple-rocky";
  const branchIndex = styleThresholds.findIndex((threshold) => style < threshold);
  if (branchIndex === -1) return "ocean";
  return ["banded-gas", "ice", "lava", "desert", "terrestrial", "lunar", "gas-atmosphere"][branchIndex];
}

test("configured planet styles resolve to their intended shader families", () => {
  assert.equal(shaderBranchFor(configuredStyle("planetC")), "banded-gas");
  assert.equal(shaderBranchFor(configuredStyle("planetD")), "terrestrial");
  assert.equal(shaderBranchFor(configuredStyle("planetH")), "gas-atmosphere");
  assert.equal(shaderBranchFor(configuredStyle("moonF")), "ice");
});

test("the remote ocean/gas world no longer falls into the lunar regolith branch", () => {
  assert.match(source, /else if\(uSurfaceStyle<7(?:\.0)?\)\{\s*\/\/ Airless rocky moon/);
  assert.match(source, /else if\(uSurfaceStyle<8\.5\)\{\s*float cloud=planetFbm/);
  assert.equal(shaderBranchFor(7), "gas-atmosphere");
});
