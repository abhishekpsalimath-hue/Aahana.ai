import {
  createUniverseStarCatalogChunk,
  UNIVERSE_STAR_CATALOG_LIMIT,
  UNIVERSE_STAR_CATALOG_MAX_CHUNK,
} from "./million-star-catalog.mjs";

const MAX_FALLBACK_STARS = 12_000;
const MAX_FALLBACK_CHUNK = 2_000;

/**
 * Build a deliberately small recovery catalog in cancellable scheduled chunks.
 * This path is only for worker failure; it never attempts the requested desktop
 * or mobile render tier on the main thread.
 */
export function createUniverseStarCatalogBuffers({
  target,
  totalCount = UNIVERSE_STAR_CATALOG_LIMIT,
  chunkSize = MAX_FALLBACK_CHUNK,
  radius = 92,
  seed = 20261222,
  schedule = (callback) => setTimeout(callback, 0),
  cancelSchedule = (handle) => clearTimeout(handle),
  onComplete,
} = {}) {
  if (!Number.isInteger(target) || target < 0 || target > MAX_FALLBACK_STARS) {
    throw new RangeError("Fallback star target must be an integer from 0 to 12,000.");
  }
  if (!Number.isInteger(totalCount) || totalCount < target || totalCount > UNIVERSE_STAR_CATALOG_LIMIT) {
    throw new RangeError("Fallback catalog total must be within the logical catalog limit.");
  }
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > MAX_FALLBACK_CHUNK ||
      chunkSize > UNIVERSE_STAR_CATALOG_MAX_CHUNK) {
    throw new RangeError("Fallback chunk size must be between 1 and 2,000.");
  }
  if (typeof schedule !== "function" || typeof cancelSchedule !== "function" ||
      typeof onComplete !== "function") {
    throw new TypeError("Fallback scheduling and completion callbacks are required.");
  }

  const buffers = {
    target,
    positions: new Float32Array(target * 3),
    colors: new Float32Array(target * 3),
    sizes: new Float32Array(target),
    opacities: new Float32Array(target),
  };
  let offset = 0;
  let cancelled = false;
  let handle = null;

  const dispose = () => {
    if (cancelled) return;
    cancelled = true;
    if (handle !== null) {
      cancelSchedule(handle);
      handle = null;
    }
  };

  const step = () => {
    handle = null;
    if (cancelled) return;
    if (offset >= target) {
      onComplete(buffers);
      return;
    }

    const count = Math.min(chunkSize, target - offset);
    const chunk = createUniverseStarCatalogChunk({
      start: offset,
      count,
      totalCount,
      radius,
      seed,
    });
    buffers.positions.set(chunk.positions, offset * 3);
    buffers.colors.set(chunk.colors, offset * 3);
    buffers.sizes.set(chunk.sizes, offset);
    buffers.opacities.set(chunk.opacities, offset);
    offset += count;

    if (offset >= target) onComplete(buffers);
    else handle = schedule(step, 0);
  };

  if (target === 0) onComplete(buffers);
  else handle = schedule(step, 0);

  return dispose;
}
