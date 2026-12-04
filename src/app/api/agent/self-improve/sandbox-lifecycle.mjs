export function createSandboxLifecycle(signal) {
  let sandbox = null;
  let stopPromise = null;

  const stopSandbox = () => {
    if (!sandbox) return Promise.resolve();
    if (!stopPromise) {
      stopPromise = Promise.resolve().then(() => sandbox.stop()).catch(() => {});
    }
    return stopPromise;
  };

  const onAbort = () => { void stopSandbox(); };
  signal?.addEventListener("abort", onAbort, { once: true });

  return {
    attach(instance) {
      sandbox = instance;
      return signal?.aborted ? stopSandbox() : Promise.resolve();
    },
    throwIfAborted() {
      if (!signal?.aborted) return;
      const error = new Error("Validation request cancelled.");
      error.code = "ABORTED";
      throw error;
    },
    cleanup() {
      signal?.removeEventListener("abort", onAbort);
      return stopSandbox();
    },
  };
}
