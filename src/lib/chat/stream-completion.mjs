/**
 * Complete a provider-finished chat stream without leaving the client stream open
 * when assistant-reply persistence fails.
 */
export async function finishAssistantStream({
  reply,
  persist,
  close,
  onPersistenceError = () => {},
  shouldClose = () => true,
} = {}) {
  if (typeof persist !== "function" || typeof close !== "function"
    || typeof onPersistenceError !== "function" || typeof shouldClose !== "function") {
    throw new TypeError("Persistence, close, and error callbacks must be functions.");
  }

  try {
    if (typeof reply === "string" && reply.trim()) {
      await persist();
    }
  } catch (error) {
    try {
      onPersistenceError(error);
    } catch {
      // Diagnostics must not prevent the client stream from terminating.
    }
  } finally {
    let closeAllowed = true;
    try {
      closeAllowed = shouldClose();
    } catch {
      // A failing cancellation guard must not leave a live stream open.
    }
    if (closeAllowed) close();
  }
}

/**
 * Share one completion promise across duplicate provider-finish notifications.
 * This prevents repeated persistence and repeated controller closure.
 */
export function createAssistantStreamFinalizer() {
  let completion = null;
  return (options) => {
    if (!completion) completion = finishAssistantStream(options);
    return completion;
  };
}
