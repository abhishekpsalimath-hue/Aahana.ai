export function createDebouncedStarBudgetTransition({
  initialTarget,
  delayMs = 120,
  schedule = (callback, delay) => setTimeout(callback, delay),
  cancelSchedule = (handle) => clearTimeout(handle),
  build,
  onReady,
}) {
  if (!Number.isInteger(initialTarget) || initialTarget < 0) {
    throw new RangeError("Initial star budget must be a non-negative integer.");
  }
  if (typeof build !== "function" || typeof onReady !== "function") {
    throw new TypeError("Star budget build and ready callbacks are required.");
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
      cancelActiveBuild = build(target, (value) => {
        if (disposed || currentGeneration !== generation) return;
        activeTarget = target;
        cancelActiveBuild = null;
        onReady(value, target);
      });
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
