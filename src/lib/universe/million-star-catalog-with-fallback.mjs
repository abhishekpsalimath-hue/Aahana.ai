import { createUniverseStarCatalogBuffers } from "./million-star-catalog-builder.mjs";
import { createUniverseStarCatalogWorker } from "./million-star-catalog-worker-client.mjs";

const FALLBACK_MAX_STARS = 12_000;
const FALLBACK_CHUNK_SIZE = 2_000;

/**
 * Prefer the worker catalogue, but retain a small, bounded main-thread catalogue
 * when workers are unavailable or return invalid data. The fallback is chunked
 * and cancellable; it never attempts to allocate the full requested tier.
 */
export function createUniverseStarCatalogWithFallback({
  target,
  workerFactory,
  onComplete,
  onFallback = () => {},
  onError = () => {},
  schedule,
  cancelSchedule,
}) {
  let disposed = false;
  let cancelFallback = null;

  const startFallback = (reason) => {
    if (disposed || cancelFallback) return;
    onFallback(reason);
    try {
      cancelFallback = createUniverseStarCatalogBuffers({
        target: Math.min(target, FALLBACK_MAX_STARS),
        totalCount: 1_000_000,
        chunkSize: FALLBACK_CHUNK_SIZE,
        ...(schedule ? { schedule } : {}),
        ...(cancelSchedule ? { cancelSchedule } : {}),
        onComplete: (buffers) => {
          if (!disposed) onComplete(buffers);
        },
      });
    } catch (error) {
      onError(error);
    }
  };

  const cancelWorker = createUniverseStarCatalogWorker({
    target,
    workerFactory,
    onComplete: (buffers) => {
      if (!disposed) onComplete(buffers);
    },
    onError: startFallback,
  });

  return () => {
    if (disposed) return;
    disposed = true;
    cancelWorker();
    cancelFallback?.();
    cancelFallback = null;
  };
}
