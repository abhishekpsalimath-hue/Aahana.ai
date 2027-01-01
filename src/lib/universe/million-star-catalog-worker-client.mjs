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
    const activeWorker = worker;
    worker = null;
    if (!activeWorker) return;

    // Each detach/termination step is best-effort. A partially broken Worker
    // implementation must not suppress the caller's recovery notification.
    try { activeWorker.onmessage = null; } catch { /* Continue teardown. */ }
    try { activeWorker.onerror = null; } catch { /* Continue teardown. */ }
    try { activeWorker.onmessageerror = null; } catch { /* Continue teardown. */ }
    try { activeWorker.terminate(); } catch { /* The worker may already be unavailable. */ }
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
