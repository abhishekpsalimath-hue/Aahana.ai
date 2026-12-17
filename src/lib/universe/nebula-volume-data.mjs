/**
 * Deterministic 3D dust samples for a nebula's depth volume.
 * The samples occupy an ellipsoid and bias toward denser inner filaments.
 */
export function createNebulaVolumeData({
  count = 320,
  width = 18,
  height = 10,
  depth = 5,
  seed = 271828,
} = {}) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(2400, Math.floor(count))) : 0;
  const safeWidth = Number.isFinite(width) && width > 0 ? Math.min(40, width) : 18;
  const safeHeight = Number.isFinite(height) && height > 0 ? Math.min(30, height) : 10;
  const safeDepth = Number.isFinite(depth) && depth > 0 ? Math.min(18, depth) : 5;
  let state = Number.isFinite(seed) ? seed >>> 0 : 271828;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const opacities = new Float32Array(safeCount);

  for (let index = 0; index < safeCount; index += 1) {
    let x = 0;
    let y = 0;
    let z = 0;
    let radius = 1;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      x = random() * 2 - 1;
      y = random() * 2 - 1;
      z = random() * 2 - 1;
      radius = x * x + y * y + z * z;
      if (radius < 1 && random() < 0.22 + Math.exp(-radius * 2.4) * 0.78) break;
    }
    const offset = index * 3;
    const safeScale = radius > 1 ? 1 / Math.sqrt(radius) : 1;
    x *= safeScale;
    y *= safeScale;
    z *= safeScale;
    positions[offset] = x * safeWidth * 0.5;
    positions[offset + 1] = y * safeHeight * 0.5;
    positions[offset + 2] = z * safeDepth * 0.5;
    const warmth = 0.82 + random() * 0.34;
    colors[offset] = Math.min(1, warmth * (0.78 + random() * 0.22));
    colors[offset + 1] = Math.min(1, warmth * (0.76 + random() * 0.24));
    colors[offset + 2] = Math.min(1, warmth * (0.9 + random() * 0.1));
    sizes[index] = 0.055 + random() * 0.16;
    opacities[index] = 0.035 + (1 - Math.min(1, radius)) * (0.08 + random() * 0.12);
  }

  return { positions, colors, sizes, opacities };
}
