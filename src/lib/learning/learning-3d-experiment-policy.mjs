const MOLECULE_ELEMENTS = Object.freeze({
  water: Object.freeze([["oxygen", "Oxygen"], ["hydrogen", "Hydrogen"]]),
  carbonDioxide: Object.freeze([["oxygen", "Oxygen"], ["carbon", "Carbon"]]),
  methane: Object.freeze([["carbon", "Carbon"], ["hydrogen", "Hydrogen"]]),
  ammonia: Object.freeze([["nitrogen", "Nitrogen"], ["hydrogen", "Hydrogen"]]),
});
const CELL_STRUCTURES = Object.freeze({
  cell: Object.freeze([
    ["nucleus", "Nucleus"], ["mitochondria", "Mitochondria"],
    ["endoplasmicReticulum", "Endoplasmic reticulum"], ["ribosomes", "Ribosomes"],
    ["membrane", "Cell membrane"],
  ]),
  "plant-cell": Object.freeze([
    ["nucleus", "Nucleus"], ["mitochondria", "Mitochondria"],
    ["chloroplasts", "Chloroplasts"], ["vacuole", "Vacuole"],
    ["cellWall", "Cell wall"], ["membrane", "Cell membrane"],
  ]),
});

export function getMoleculeFocusOptions(moleculeId) {
  const elements = MOLECULE_ELEMENTS[moleculeId] || MOLECULE_ELEMENTS.water;
  return [["all", "All atoms"], ...elements.map(([id, label]) => [id, label])];
}

export function getCellFocusOptions(modelId) {
  const structures = CELL_STRUCTURES[modelId];
  return structures ? [["all", "All"], ...structures.map(([id, label]) => [id, label])] : [];
}

export function normalizeLearning3DExperimentState(input, modelId) {
  const state = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const moleculeId = Object.hasOwn(MOLECULE_ELEMENTS, state.chemistryMolecule) ? state.chemistryMolecule : "water";
  const moleculeRoles = MOLECULE_ELEMENTS[moleculeId].map(([id]) => id);
  const cellOptions = getCellFocusOptions(modelId).map(([id]) => id);
  return Object.freeze({
    chemistryMolecule: moleculeId,
    chemistryFocus: moleculeRoles.includes(state.chemistryFocus) ? state.chemistryFocus : "all",
    chemistryShowBonds: state.chemistryShowBonds !== false,
    cellFocus: cellOptions.includes(state.cellFocus) ? state.cellFocus : "all",
  });
}

export function clampLearningConceptIndex(index, stepCount) {
  if (!Number.isInteger(stepCount) || stepCount < 1) return 0;
  if (!Number.isInteger(index)) return 0;
  return Math.max(0, Math.min(stepCount - 1, index));
}
