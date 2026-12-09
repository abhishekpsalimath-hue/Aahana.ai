const BOND_LENGTH_ANGSTROMS = 0.9572;
const HALF_BOND_ANGLE_RADIANS = (104.5 / 2) * Math.PI / 180;
const hydrogenX = Math.sin(HALF_BOND_ANGLE_RADIANS) * BOND_LENGTH_ANGSTROMS;
const hydrogenY = 0.08 - Math.cos(HALF_BOND_ANGLE_RADIANS) * BOND_LENGTH_ANGSTROMS;

export const WATER_MOLECULE_ATOMS = Object.freeze([
  Object.freeze({ role: "oxygen", position: Object.freeze([0, 0.08, 0]), radius: 0.36, color: 0xe66b78 }),
  Object.freeze({ role: "hydrogen", position: Object.freeze([-hydrogenX, hydrogenY, 0]), radius: 0.23, color: 0xe9edf7 }),
  Object.freeze({ role: "hydrogen", position: Object.freeze([hydrogenX, hydrogenY, 0]), radius: 0.23, color: 0xe9edf7 }),
]);
