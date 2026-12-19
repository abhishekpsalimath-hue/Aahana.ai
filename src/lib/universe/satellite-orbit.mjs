export function getOrbitingSatellitePosition({ parent, radius, height = 0, phase = 0, meanMotion = 1, elapsed = 0 }) {
  const values = [parent?.x, parent?.y, parent?.z, radius, height, phase, meanMotion, elapsed];
  if (!values.every(Number.isFinite)) throw new TypeError("Satellite orbit values must be finite numbers");
  if (radius < 0) throw new RangeError("Satellite orbit radius must be non-negative");
  const angle = phase + meanMotion * elapsed;
  return { x: parent.x + Math.cos(angle) * radius, y: parent.y + height, z: parent.z + Math.sin(angle) * radius };
}
