/**
 * Deterministic star catalog data for the layered Universe background.
 * A steep brightness distribution keeps faint stars numerous and bright stars rare.
 */
function mulberry32(seed) {
  return function random() {
    let value = seed += 0x6D2B79F5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const STELLAR_PALETTE = [
  { weight: 0.08, color: [1.0, 0.72, 0.52] },
  { weight: 0.34, color: [1.0, 0.88, 0.72] },
  { weight: 0.38, color: [0.91, 0.93, 1.0] },
  { weight: 0.17, color: [0.72, 0.82, 1.0] },
  { weight: 0.03, color: [0.58, 0.72, 1.0] },
];

function pickStellarColor(random) {
  const value = random();
  let threshold = 0;
  for (const entry of STELLAR_PALETTE) {
    threshold += entry.weight;
    if (value <= threshold) return entry.color;
  }
  return STELLAR_PALETTE[STELLAR_PALETTE.length - 1].color;
}

export function createStarfieldLayerData({
  count = 500,
  depth = -20,
  spread = 72,
  size = 1,
  seed = 314159,
} = {}) {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(5000, Math.floor(count))) : 0;
  const safeDepth = Number.isFinite(depth) ? Math.max(-120, Math.min(-2, depth)) : -20;
  const safeSpread = Number.isFinite(spread) && spread > 0 ? Math.min(160, spread) : 72;
  const safeSize = Number.isFinite(size) && size > 0 ? Math.min(8, size) : 1;
  const random = mulberry32(Number.isFinite(seed) ? seed >>> 0 : 314159);
  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);

  for (let index = 0; index < safeCount; index += 1) {
    const offset = index * 3;
    positions[offset] = (random() - 0.5) * safeSpread;
    positions[offset + 1] = (random() - 0.5) * safeSpread * 0.62;
    positions[offset + 2] = safeDepth - random() * 25;
    const brightness = 0.55 + Math.pow(random(), 2.6) * 1.8;
    sizes[index] = safeSize * brightness;
    colors.set(pickStellarColor(random), offset);
  }

  return { positions, colors, sizes };
}
