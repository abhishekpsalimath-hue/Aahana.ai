const FALLBACK_STAR_COUNT = 12_000;
const CHUNK_SIZE = 1_000;
const MAX_TARGET = 1_000_000;

function safeCallback(callback, value) {
  if (typeof callback === "function") callback(value);
}

function createFallbackCatalog(schedule, cancelSchedule, onComplete, isCancelled) {
  const positions = new Float32Array(FALLBACK_STAR_COUNT * 3);
  const colors = new Float32Array(FALLBACK_STAR_COUNT * 3);
  const sizes = new Float32Array(FALLBACK_STAR_COUNT);
  let cursor = 0;
  let handle = null;

  const step = () => {
    handle = null;
    if (isCancelled()) return;
    const end = Math.min(cursor + CHUNK_SIZE, FALLBACK_STAR_COUNT);
    for (; cursor < end; cursor += 1) {
      const t = (cursor + 0.5) / FALLBACK_STAR_COUNT;
      const y = 1 - 2 * t;
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = cursor * 2.399963229728653;
      const offset = cursor * 3;
      positions[offset] = Math.cos(angle) * radius;
      positions[offset + 1] = y;
      positions[offset + 2] = Math.sin(angle) * radius;
      const warmth = ((cursor * 17) % 101) / 100;
      colors[offset] = 0.72 + warmth * 0.28;
      colors[offset + 1] = 0.72 + (1 - warmth) * 0.2;
      colors[offset + 2] = 0.92 + warmth * 0.08;
      sizes[cursor] = 0.65 + ((cursor * 13) % 100) / 100 * 0.75;
    }
    if (cursor < FALLBACK_STAR_COUNT) {
      handle = schedule(step);
      return;
    }
    if (!isCancelled()) onComplete(Object.freeze({
      target: FALLBACK_STAR_COUNT,
      positions,
      colors,
      sizes,
      fallback: true,
    }));
  };
  handle = schedule(step);
  return () => {
    if (handle !== null) cancelSchedule(handle);
  };
}

/** Worker-first star catalogue with a bounded, cancellable main-thread fallback. */
export function createUniverseStarCatalogWithFallback({
  target = MAX_TARGET,
  workerFactory,
  onComplete,
  onFallback,
  schedule = (callback) => setTimeout(callback, 0),
  cancelSchedule = (handle) => clearTimeout(handle),
} = {}) {
  const requestedTarget = Number.isFinite(target)
    ? Math.max(1, Math.min(MAX_TARGET, Math.floor(target)))
    : MAX_TARGET;
  let cancelled = false;
  let completed = false;
  let worker = null;
  let cancelFallback = null;

  const finish = (buffers) => {
    if (cancelled || completed) return false;
    if (!(buffers?.positions instanceof Float32Array) ||
        !Number.isInteger(buffers.target) ||
        buffers.positions.length !== buffers.target * 3 ||
        buffers.target < 1 || buffers.target > MAX_TARGET ||
        !(buffers.colors instanceof Float32Array) ||
        buffers.colors.length !== buffers.target * 3 ||
        !(buffers.sizes instanceof Float32Array) ||
        buffers.sizes.length !== buffers.target) return false;
    completed = true;
    safeCallback(onComplete, buffers);
    return true;
  };

  const fallback = (reason) => {
    if (cancelled || completed || cancelFallback) return;
    if (worker) {
      worker.terminate?.();
      worker = null;
    }
    safeCallback(onFallback, new Error(reason));
    cancelFallback = createFallbackCatalog(
      schedule, cancelSchedule, finish, () => cancelled || completed,
    );
  };

  try {
    if (typeof workerFactory !== "function") throw new Error("unavailable");
    worker = workerFactory();
    if (!worker || typeof worker.postMessage !== "function") throw new Error("unavailable");
    worker.onmessage = (event) => {
      if (cancelled || completed) return;
      const data = event?.data;
      if (data?.type === "error") {
        fallback("The Universe star catalogue worker failed.");
        return;
      }
      if (!finish(data?.buffers ?? data)) {
        fallback("The Universe star catalogue worker returned invalid buffers.");
      }
    };
    worker.onerror = () => fallback("The Universe star catalogue worker failed.");
    worker.onmessageerror = () => fallback("The Universe star catalogue worker failed.");
    worker.postMessage({ type: "generate-universe-star-catalog", target: requestedTarget });
  } catch {
    fallback("The Universe star catalogue worker is unavailable.");
  }

  return () => {
    if (cancelled) return;
    cancelled = true;
    if (cancelFallback) cancelFallback();
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate?.();
      worker = null;
    }
  };
}
