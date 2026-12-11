/**
 * Own the upstream reader independently from ReadableStream.start().
 *
 * start() intentionally returns synchronously so downstream cancellation can
 * reach cancel() while the pump is reading or while completion persistence is
 * pending. A long-running async start() would delay the underlying cancel
 * algorithm until start settles.
 */
export function createAssistantStreamSource({
  reader,
  signal,
  onChunk,
  onFinish,
  onError = () => {},
} = {}) {
  if (!reader || typeof reader.read !== "function" || typeof reader.cancel !== "function"
    || typeof reader.releaseLock !== "function") {
    throw new TypeError("A readable stream reader is required.");
  }
  if (typeof onChunk !== "function" || typeof onFinish !== "function" || typeof onError !== "function") {
    throw new TypeError("Chunk, finish, and error handlers must be functions.");
  }

  let cancelled = false;
  let streamController = null;
  let pumpPromise = Promise.resolve();

  const isCancelled = () => cancelled || Boolean(signal?.aborted);
  const cancelUpstream = (reason) => {
    try {
      return Promise.resolve(reader.cancel(reason)).catch(() => {});
    } catch {
      return Promise.resolve();
    }
  };
  const onAbort = () => {
    cancelled = true;
    void cancelUpstream(signal?.reason);
    // A request abort is not the same as downstream cancel(): error the
    // still-open response stream so an attached consumer cannot wait forever.
    try {
      if (streamController) streamController.error(signal?.reason ?? new Error("Request aborted."));
    } catch {
      // The downstream consumer may already have cancelled or closed.
    }
  };

  return {
    start(controller) {
      streamController = controller;
      signal?.addEventListener?.("abort", onAbort, { once: true });
      if (signal?.aborted) onAbort();

      // Do not return this promise from start(): cancel() must remain callable
      // while persistence is pending.
      pumpPromise = (async () => {
        try {
          while (!isCancelled()) {
            const { value, done } = await reader.read();
            if (done) break;
            if (isCancelled()) return;
            onChunk(value, controller);
          }

          if (isCancelled()) return;
          await onFinish(controller, isCancelled);
        } catch (error) {
          if (!isCancelled()) {
            try {
              onError(error);
            } catch {
              // Diagnostics must not prevent stream error propagation.
            }
            try {
              controller.error(error);
            } catch {
              // The consumer may have cancelled while an error was propagating.
            }
          }
        } finally {
          signal?.removeEventListener?.("abort", onAbort);
          try {
            reader.releaseLock();
          } catch {
            // A cancelled/errored reader may already have released its lock.
          }
        }
      })();
    },
    cancel(reason) {
      cancelled = true;
      return cancelUpstream(reason);
    },
    // Exposed for deterministic lifecycle tests; ReadableStream ignores it.
    get settled() {
      return pumpPromise;
    },
  };
}
