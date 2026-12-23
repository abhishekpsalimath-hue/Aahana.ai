import { createUniverseStarCatalogChunk } from "./million-star-catalog.mjs";

export function createUniverseStarCatalogBuffers({
  target,
  totalCount = 1_000_000,
  chunkSize = 10_000,
  radius = 92,
  seed = 20261222,
  schedule = (callback) => setTimeout(callback, 0),
  cancelSchedule = (handle) => clearTimeout(handle),
  onComplete,
}) {
  if (!Number.isInteger(target) || target < 0 || target > totalCount) {
    throw new RangeError("Star catalog target must be an integer within the catalog size.");
  }
  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    throw new RangeError("Star catalog chunk size must be a positive integer.");
  }
  if (typeof onComplete !== "function") {
    throw new TypeError("Star catalog completion callback is required.");
  }

  const positions = new Float32Array(target * 3);
  const colors = new Float32Array(target * 3);
  const sizes = new Float32Array(target);
  const opacities = new Float32Array(target);
  let offset = 0;
  let scheduledHandle = null;
  let cancelled = false;

  const step = () => {
    scheduledHandle = null;
    if (cancelled) return;
    if (offset >= target) {
      onComplete({ target, positions, colors, sizes, opacities });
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
    positions.set(chunk.positions, offset * 3);
    colors.set(chunk.colors, offset * 3);
    sizes.set(chunk.sizes, offset);
    opacities.set(chunk.opacities, offset);
    offset += count;

    if (offset >= target) {
      onComplete({ target, positions, colors, sizes, opacities });
    } else {
      scheduledHandle = schedule(step, 0);
    }
  };

  scheduledHandle = schedule(step, 0);
  return () => {
    cancelled = true;
    if (scheduledHandle !== null) {
      cancelSchedule(scheduledHandle);
      scheduledHandle = null;
    }
  };
}
