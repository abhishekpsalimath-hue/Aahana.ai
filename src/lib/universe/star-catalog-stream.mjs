/**
 * Bounded, deterministic windows into Aahana's virtual million-star catalogue.
 *
 * The full catalogue is addressable by stable global index, but only a bounded
 * window is materialized as GPU attributes at a time. Callers can replace a
 * window as the observer changes region/LOD instead of allocating one million
 * Three.js vertices on memory-constrained devices.
 */
export const UNIVERSE_STAR_CATALOG_SIZE = 1_000_000;
export const UNIVERSE_STAR_TILE_MAX = 20_000;

function hash32(value) {
  let x = value >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}

function unitRandom(index, salt) {
  return hash32((Math.imul(index + 1, 0x9e3779b1) ^ salt) >>> 0) / 4294967296;
}

/**
 * Materialize a contiguous, deterministic catalogue window.
 * Each global index maps to one point on a near-uniform spherical shell.
 */
export function createStarCatalogTile({
  startIndex = 0,
  count = 2_400,
  totalStars = UNIVERSE_STAR_CATALOG_SIZE,
  radius = 78,
  seed = 161803,
} = {}) {
  const safeTotal = Number.isSafeInteger(totalStars) && totalStars > 0
    ? Math.min(UNIVERSE_STAR_CATALOG_SIZE, totalStars) : UNIVERSE_STAR_CATALOG_SIZE;
  const safeStart = Number.isSafeInteger(startIndex) ? Math.max(0, Math.min(safeTotal, startIndex)) : 0;
  const requestedCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const safeCount = Math.min(UNIVERSE_STAR_TILE_MAX, requestedCount, safeTotal - safeStart);
  const safeRadius = Number.isFinite(radius) && radius > 0 ? Math.min(180, radius) : 78;
  const safeSeed = Number.isFinite(seed) ? seed >>> 0 : 161803;
  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const sizes = new Float32Array(safeCount);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let localIndex = 0; localIndex < safeCount; localIndex += 1) {
    const globalIndex = safeStart + localIndex;
    const y = 1 - 2 * ((globalIndex + 0.5) / safeTotal);
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const jitter = (unitRandom(globalIndex, safeSeed) - 0.5) * 0.035;
    const angle = goldenAngle * globalIndex + jitter;
    const distance = safeRadius * (0.992 + unitRandom(globalIndex, safeSeed ^ 0xa5a5a5a5) * 0.016);
    const offset = localIndex * 3;
    positions[offset] = Math.cos(angle) * ring * distance;
    positions[offset + 1] = y * distance;
    positions[offset + 2] = Math.sin(angle) * ring * distance;

    const temperature = unitRandom(globalIndex, safeSeed ^ 0x3c6ef372);
    colors[offset] = temperature < 0.16 ? 1 : 0.72 + temperature * 0.28;
    colors[offset + 1] = temperature < 0.16 ? 0.78 : 0.78 + unitRandom(globalIndex, safeSeed ^ 0x1bf5a9d9) * 0.2;
    colors[offset + 2] = temperature < 0.16 ? 0.62 : 1;
    sizes[localIndex] = 0.45 + Math.pow(unitRandom(globalIndex, safeSeed ^ 0x510e527f), 2.4) * 1.8;
  }

  return Object.freeze({
    startIndex: safeStart,
    endIndex: safeStart + safeCount,
    totalStars: safeTotal,
    positions,
    colors,
    sizes,
  });
}

/**
 * Conservative visible-point budget. This is a rendering ceiling, not a
 * measured FPS promise; hardware hints never increase the mobile budget.
 */
export function getStarCatalogRenderBudget({
  compact = false,
  lowPower = false,
  zoom = 1,
} = {}) {
  const safeZoom = Number.isFinite(zoom) ? Math.max(0.5, Math.min(4, zoom)) : 1;
  const base = compact ? (lowPower ? 1_200 : 2_400) : 6_000;
  return Math.min(12_000, Math.max(600, Math.round(base * Math.sqrt(safeZoom))));
}
