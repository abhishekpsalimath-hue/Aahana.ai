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

test("every configured planet and moon resolves to its intended shader family", () => {
  const expected = {
    planetA: "purple-rocky",
    planetB: "banded-gas",
    moon: "purple-rocky",
    planetC: "banded-gas",
    planetD: "terrestrial",
    planetE: "ice",
    planetF: "lava",
    moonE: "ice",
    moonC: "purple-rocky",
    moonD: "banded-gas",
    planetG: "desert",
    moonF: "ice",
    planetH: "gas-atmosphere",
  };
  for (const [name, family] of Object.entries(expected)) {
    assert.equal(shaderBranchFor(configuredStyle(name)), family, name);
  }
});

test("the remote gas world does not fall into the lunar regolith branch", () => {
  assert.match(source, /else if\(uSurfaceStyle<7(?:\.0)?\)\{\s*\/\/ Airless rocky moon/);
  assert.match(source, /else if\(uSurfaceStyle<8\.5\)\{\s*float cloud=planetFbm/);
  assert.equal(shaderBranchFor(7), "gas-atmosphere");
});


test("planet surface shader preserves every exact style boundary", () => {
  const boundaries = [
    [0.5, "banded-gas"],
    [1.5, "ice"],
    [2.5, "lava"],
    [3.5, "desert"],
    [4.5, "terrestrial"],
    [6.5, "lunar"],
    [7.0, "gas-atmosphere"],
    [8.5, "ocean"],
  ];
  for (const [style, expected] of boundaries) {
    assert.equal(shaderBranchFor(style), expected, `style boundary ${style}`);
  }
});
