/**
 * Builds the large Universe star buffers off the browser main thread.
 * The returned disposer terminates the worker and discards any late result.
 */
export function createUniverseStarCatalogWorker({
  target,
  totalCount = 1_000_000,
  chunkSize = 10_000,
  radius = 92,
  seed = 20261222,
  workerFactory,
  onComplete,
  onError = () => {},
}) {
  if (!Number.isInteger(target) || target < 0 || target > totalCount) {
    throw new RangeError("Star catalog target must be an integer within the catalog size.");
  }
  if (typeof workerFactory !== "function" || typeof onComplete !== "function") {
    throw new TypeError("Star catalog worker factory and completion callback are required.");
  }

  let worker;
  let disposed = false;
  const cleanup = () => {
    if (!worker) return;
    worker.onmessage = null;
    worker.onerror = null;
    worker.onmessageerror = null;
    worker.terminate();
    worker = null;
  };

  try {
    worker = workerFactory();
    worker.onmessage = (event) => {
      if (disposed) return;
      const message = event?.data || {};
      if (message.type === "complete") {
        const buffers = message.buffers;
        cleanup();
        if (buffers?.target !== target || !(buffers.positions instanceof Float32Array) ||
            !(buffers.colors instanceof Float32Array) || !(buffers.sizes instanceof Float32Array) ||
            !(buffers.opacities instanceof Float32Array) ||
            buffers.positions.length !== target * 3 || buffers.colors.length !== target * 3 ||
            buffers.sizes.length !== target || buffers.opacities.length !== target) {
          onError(new Error("The Universe star catalogue worker returned invalid buffers."));
          return;
        }
        onComplete(buffers);
      } else if (message.type === "error") {
        cleanup();
        onError(new Error("The Universe star catalogue could not be prepared."));
      } else {
        // Unknown or empty protocol messages must not leave the renderer waiting forever.
        cleanup();
        onError(new Error("The Universe star catalogue worker returned an unsupported response."));
      }
    };
    worker.onerror = () => {
      if (disposed) return;
      cleanup();
      onError(new Error("The Universe star catalogue worker failed."));
    };
    worker.onmessageerror = () => {
      if (disposed) return;
      cleanup();
      onError(new Error("The Universe star catalogue worker response was invalid."));
    };
    worker.postMessage({ type: "build", target, totalCount, chunkSize, radius, seed });
  } catch {
    cleanup();
    onError(new Error("The Universe star catalogue worker is unavailable."));
  }

  return () => {
    if (disposed) return;
    disposed = true;
    if (worker) {
      try { worker.postMessage({ type: "cancel" }); } catch {}
      cleanup();
    }
  };
}
