const DEFAULT_FAILURE = Object.freeze({ status: 502, code: "IMAGE_PROVIDER_FAILURE", message: "Aahana could not complete this image request. Please try again." });

export function classifyCloudflareImageFailure(status, errors = [], operation = "generation") {
  const action = operation === "editing" ? "edit" : "generate";
  const actionNoun = operation === "editing" ? "editing" : "generation";

  // Providers may return several diagnostics; do not miss a prompt rejection
  // merely because a generic diagnostic appears first in the array.
  const hasPromptRejection = Array.isArray(errors) && errors.some((entry) => Number(entry?.code) === 3030);
  if (hasPromptRejection) return { status: 400, code: "IMAGE_PROMPT_REJECTED", message: "The image service could not accept this prompt. Please revise the request and try again." };
  if (status === 401) return { status: 503, code: "IMAGE_PROVIDER_AUTH", message: `Image ${actionNoun} is temporarily unavailable because provider authentication needs attention.` };
  if (status === 403) return { status: 503, code: "IMAGE_PROVIDER_PERMISSION", message: `Image ${actionNoun} is not enabled for the connected provider account yet.` };
  if (status === 429) return { status: 429, code: "IMAGE_PROVIDER_RATE_LIMIT", message: `The image-${action} service has reached its current usage limit. Please try again later.` };
  if (status === 400) return { status: 400, code: "IMAGE_PROVIDER_INVALID_REQUEST", message: "The image service could not accept this request. Try a shorter or clearer description." };
  if (status >= 500) return { status: 503, code: "IMAGE_PROVIDER_UNAVAILABLE", message: `Image ${actionNoun} is temporarily unavailable. Please try again.` };
  return { ...DEFAULT_FAILURE };
}
