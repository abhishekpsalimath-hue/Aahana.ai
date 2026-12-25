/**
 * Deterministic, bounded point data for the Universe's volumetric dust layer.
 * Uses a seeded PRNG so renders and tests stay reproducible.
 */
function mulberry32(seed) {
  return function random() {
    let value = seed += 0x6D2B79F5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const DUST_PALETTE = [
  [0.66, 0.49, 0.91],
  [0.38, 0.72, 0.82],
  [0.86, 0.78, 0.96],
];

export function createCosmicDustField({
  count = 500,
  seed = 271828,
  spread = 72,
  depth = -30,
} = {}) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(3000, Math.floor(count))) : 0;
  const safeSpread = Number.isFinite(spread) && spread > 0 ? Math.min(spread, 120) : 72;
  const safeDepth = Number.isFinite(depth) ? Math.max(-90, Math.min(-8, depth)) : -30;
  const random = mulberry32(Number.isFinite(seed) ? seed >>> 0 : 271828);
  const positions = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const colors = new Float32Array(safeCount * 3);

  for (let index = 0; index < safeCount; index += 1) {
    const offset = index * 3;
    // Uniform volume sampling inside a 3D ellipsoid. The prior rectangular
    // slab made the dust read as a shallow horizontal sheet when orbiting.
    // Isotropic direction + cube-root radius avoids centre clustering.
    const vertical = random() * 2 - 1;
    const azimuth = random() * Math.PI * 2;
    const radial = Math.cbrt(random());
    const horizontal = Math.sqrt(Math.max(0, 1 - vertical * vertical));
    const x = Math.cos(azimuth) * horizontal * radial;
    const y = vertical * radial;
    const z = Math.sin(azimuth) * horizontal * radial;
    positions[offset] = x * safeSpread * 0.5;
    positions[offset + 1] = y * safeSpread * 0.26;
    positions[offset + 2] = safeDepth + z * safeSpread * 0.36;
    sizes[index] = 0.45 + random() * 1.25;
    const tint = DUST_PALETTE[Math.floor(random() * DUST_PALETTE.length)];
    colors[offset] = tint[0];
    colors[offset + 1] = tint[1];
    colors[offset + 2] = tint[2];
  }

  return { positions, sizes, colors };
}
