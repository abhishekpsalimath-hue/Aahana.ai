/**
 * Complete a provider-finished chat stream without leaving the client stream open
 * when assistant-reply persistence fails.
 */
export async function finishAssistantStream({
  reply,
  persist,
  close,
  onPersistenceError = () => {},
} = {}) {
  if (typeof persist !== "function" || typeof close !== "function" || typeof onPersistenceError !== "function") {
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
    close();
  }
}
