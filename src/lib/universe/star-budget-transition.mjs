export function createDebouncedStarBudgetTransition({
  initialTarget,
  delayMs = 120,
  schedule = (callback, delay) => setTimeout(callback, delay),
  cancelSchedule = (handle) => clearTimeout(handle),
  build,
  onReady,
  onError = () => {},
}) {
  if (!Number.isInteger(initialTarget) || initialTarget < 0) {
    throw new RangeError("Initial star budget must be a non-negative integer.");
  }
  if (typeof build !== "function" || typeof onReady !== "function" || typeof onError !== "function") {
    throw new TypeError("Star budget build, ready, and error callbacks are required.");
  }

  let activeTarget = initialTarget;
  let requestedTarget = initialTarget;
  let debounceHandle = null;
  let cancelActiveBuild = null;
  let generation = 0;
  let disposed = false;

  const request = (target) => {
    if (disposed) return;
    if (!Number.isInteger(target) || target < 0) {
      throw new RangeError("Star budget must be a non-negative integer.");
    }
    if (target === requestedTarget) return;

    requestedTarget = target;
    if (debounceHandle !== null) cancelSchedule(debounceHandle);
    debounceHandle = null;
    cancelActiveBuild?.();
    cancelActiveBuild = null;
    const currentGeneration = ++generation;

    // Returning to the active tier cancels pending work without replacing the
    // currently displayed geometry.
    if (target === activeTarget) return;

    debounceHandle = schedule(() => {
      debounceHandle = null;
      if (disposed || currentGeneration !== generation) return;

      let completedSynchronously = false;
      try {
        const cancelBuild = build(
          target,
          (value) => {
            if (disposed || currentGeneration !== generation) return;
            activeTarget = target;
            requestedTarget = target;
            cancelActiveBuild = null;
            completedSynchronously = true;
            onReady(value, target);
          },
          (error) => {
            if (disposed || currentGeneration !== generation) return;
            cancelActiveBuild = null;
            // A failed build never becomes the active tier. Reset the request
            // so the same tier can be retried from an explicit user action.
            requestedTarget = activeTarget;
            completedSynchronously = true;
            onError(error, target);
          },
        );

        // A test adapter or cache may complete synchronously. Do not retain a
        // stale disposer after its completion callback has already run.
        if (typeof cancelBuild === "function") {
          if (completedSynchronously || disposed || currentGeneration !== generation) {
            cancelBuild();
          } else {
            cancelActiveBuild = cancelBuild;
          }
        }
      } catch (error) {
        if (disposed || currentGeneration !== generation) return;
        cancelActiveBuild = null;
        // Synchronous failures are retryable just like worker event failures.
        requestedTarget = activeTarget;
        onError(error, target);
      }
    }, delayMs);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    generation += 1;
    if (debounceHandle !== null) cancelSchedule(debounceHandle);
    debounceHandle = null;
    cancelActiveBuild?.();
    cancelActiveBuild = null;
  };

  return { request, dispose };
}
