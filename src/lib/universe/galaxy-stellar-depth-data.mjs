/**
 * Deterministic thin-disk stellar samples for distant galaxy depth layers.
 * Samples follow a softly wound multi-arm disk with a compact central bulge.
 */
export function createGalaxyStellarDepthData({
  count = 128,
  width = 12,
  height = 8,
  depth = 0.8,
  seed = 314159,
  arms = 4,
} = {}) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(1600, Math.floor(count))) : 0;
  const safeWidth = Number.isFinite(width) && width > 0 ? Math.min(40, width) : 12;
  const safeHeight = Number.isFinite(height) && height > 0 ? Math.min(30, height) : 8;
  const safeDepth = Number.isFinite(depth) && depth > 0 ? Math.min(4, depth) : 0.8;
  const safeArms = Number.isFinite(arms) ? Math.max(2, Math.min(6, Math.floor(arms))) : 4;
  let state = Number.isFinite(seed) ? seed >>> 0 : 314159;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const opacities = new Float32Array(safeCount);

  for (let index = 0; index < safeCount; index += 1) {
    const arm = Math.floor(random() * safeArms);
    const radius = Math.sqrt(random()) * 0.96;
    const spiralAngle = (arm / safeArms) * Math.PI * 2 + radius * 5.4;
    const angle = spiralAngle + (random() - 0.5) * (0.16 + radius * 0.34);
    const bulgeBias = random() < 0.2;
    const radial = bulgeBias ? Math.sqrt(random()) * 0.24 : radius;
    const x = Math.cos(angle) * radial + (random() - 0.5) * 0.045;
    const y = Math.sin(angle) * radial + (random() - 0.5) * 0.045;
    const z = (random() - 0.5) * (0.12 + (1 - radial) * 0.28);
    const offset = index * 3;
    positions[offset] = x * safeWidth * 0.5;
    positions[offset + 1] = y * safeHeight * 0.5;
    positions[offset + 2] = z * safeDepth;
    const core = 1 - Math.min(1, radial);
    const warmth = 0.72 + random() * 0.28;
    colors[offset] = Math.min(1, warmth * (0.78 + core * 0.2));
    colors[offset + 1] = Math.min(1, warmth * (0.82 + core * 0.14));
    colors[offset + 2] = Math.min(1, warmth * (0.94 + core * 0.06));
    sizes[index] = 0.045 + random() * 0.12;
    opacities[index] = 0.035 + core * (0.06 + random() * 0.1);
  }

  return { positions, colors, sizes, opacities };
}
