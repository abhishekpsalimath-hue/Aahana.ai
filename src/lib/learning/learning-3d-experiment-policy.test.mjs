import test from "node:test";
import assert from "node:assert/strict";
import {
  clampLearningConceptIndex,
  getCellFocusOptions,
  getMoleculeFocusOptions,
  normalizeLearning3DExperimentState,
} from "./learning-3d-experiment-policy.mjs";

test("offers only elements that exist in the selected molecule", () => {
  assert.deepEqual(getMoleculeFocusOptions("water"), [["all", "All atoms"], ["oxygen", "Oxygen"], ["hydrogen", "Hydrogen"]]);
  assert.deepEqual(getMoleculeFocusOptions("carbonDioxide"), [["all", "All atoms"], ["oxygen", "Oxygen"], ["carbon", "Carbon"]]);
  assert.deepEqual(getMoleculeFocusOptions("methane"), [["all", "All atoms"], ["carbon", "Carbon"], ["hydrogen", "Hydrogen"]]);
  assert.deepEqual(getMoleculeFocusOptions("ammonia"), [["all", "All atoms"], ["nitrogen", "Nitrogen"], ["hydrogen", "Hydrogen"]]);
});

test("falls back to all atoms when a selected element is absent from the molecule", () => {
  const state = normalizeLearning3DExperimentState({ chemistryMolecule: "methane", chemistryFocus: "oxygen" }, "molecule");
  assert.equal(state.chemistryFocus, "all");
  assert.equal(state.chemistryMolecule, "methane");
});

test("preserves valid bond visibility and safely defaults malformed experiment state", () => {
  assert.equal(normalizeLearning3DExperimentState({ chemistryShowBonds: false }, "molecule").chemistryShowBonds, false);
  assert.deepEqual(normalizeLearning3DExperimentState(null, "molecule"), {
    chemistryMolecule: "water", chemistryFocus: "all", chemistryShowBonds: true, cellFocus: "all",
  });
});

test("exposes only structures present in the selected cell model", () => {
  const animal = getCellFocusOptions("cell").map(([id]) => id);
  const plant = getCellFocusOptions("plant-cell").map(([id]) => id);
  assert.ok(animal.includes("endoplasmicReticulum"));
  assert.ok(animal.includes("ribosomes"));
  assert.ok(!animal.includes("chloroplasts"));
  assert.ok(plant.includes("chloroplasts"));
  assert.ok(plant.includes("vacuole"));
  assert.ok(plant.includes("cellWall"));
  assert.ok(!plant.includes("endoplasmicReticulum"));
});

test("rejects a cell focus that does not exist in the active cell model", () => {
  assert.equal(normalizeLearning3DExperimentState({ cellFocus: "chloroplasts" }, "cell").cellFocus, "all");
  assert.equal(normalizeLearning3DExperimentState({ cellFocus: "chloroplasts" }, "plant-cell").cellFocus, "chloroplasts");
});

test("clamps guided discovery indexes to available steps", () => {
  assert.equal(clampLearningConceptIndex(2, 3), 2);
  assert.equal(clampLearningConceptIndex(9, 3), 2);
  assert.equal(clampLearningConceptIndex(-2, 3), 0);
  assert.equal(clampLearningConceptIndex("1", 3), 0);
  assert.equal(clampLearningConceptIndex(2, 0), 0);
});
