import {
  createUniverseStarCatalogChunk,
  UNIVERSE_STAR_CATALOG_LIMIT,
  UNIVERSE_STAR_CATALOG_MAX_CHUNK,
} from "./million-star-catalog.mjs";

let cancelled = false;

self.addEventListener("message", (event) => {
  const message = event.data || {};
  if (message.type === "cancel") {
    cancelled = true;
    return;
  }
  if (message.type !== "build") return;

  cancelled = false;
  const target = Number.isInteger(message.target)
    ? Math.max(0, Math.min(UNIVERSE_STAR_CATALOG_LIMIT, message.target))
    : 0;
  const totalCount = Number.isInteger(message.totalCount)
    ? Math.max(0, Math.min(UNIVERSE_STAR_CATALOG_LIMIT, message.totalCount))
    : UNIVERSE_STAR_CATALOG_LIMIT;
  const safeTarget = Math.min(target, totalCount);
  const chunkSize = Number.isInteger(message.chunkSize)
    ? Math.max(1, Math.min(UNIVERSE_STAR_CATALOG_MAX_CHUNK, message.chunkSize))
    : 10_000;
  const radius = Number.isFinite(message.radius) && message.radius > 0 ? message.radius : 92;
  const seed = Number.isFinite(message.seed) ? message.seed : 20261222;

  // These allocations and all procedural generation happen in this worker,
  // never on the UI thread. Transfer the completed buffers back without copies.
  const positions = new Float32Array(safeTarget * 3);
  const colors = new Float32Array(safeTarget * 3);
  const sizes = new Float32Array(safeTarget);
  const opacities = new Float32Array(safeTarget);
  let offset = 0;

  const step = () => {
    if (cancelled) return;
    if (offset >= safeTarget) {
      self.postMessage({
        type: "complete",
        buffers: { target: safeTarget, positions, colors, sizes, opacities },
      }, [positions.buffer, colors.buffer, sizes.buffer, opacities.buffer]);
      return;
    }

    const count = Math.min(chunkSize, safeTarget - offset);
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
    setTimeout(step, 0);
  };

  try {
    step();
  } catch {
    self.postMessage({ type: "error", message: "The Universe star catalogue could not be prepared." });
  }
});
