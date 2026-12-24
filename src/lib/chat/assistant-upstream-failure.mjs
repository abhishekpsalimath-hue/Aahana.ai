const TIMEOUT_FAILURE = Object.freeze({
  error: "Aahana's AI service took too long to respond. Please retry.",
  code: "AI_UPSTREAM_TIMEOUT",
  status: 504,
});

const CONNECTION_FAILURE = Object.freeze({
  error: "Aahana could not connect to the AI service. Please try again.",
  code: "AI_UPSTREAM_CONNECTION_FAILED",
  status: 502,
});

/**
 * Return a safe, actionable client failure for an upstream AI request.
 * Provider exception messages are deliberately never exposed to clients.
 */
export function getAssistantUpstreamFailure(error) {
  let name = "";
  try {
    name = error?.name;
  } catch {
    // A hostile or malformed error object must still map to a safe fallback.
  }
  return name === "TimeoutError" ? TIMEOUT_FAILURE : CONNECTION_FAILURE;
}
