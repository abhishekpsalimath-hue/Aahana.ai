const DEFAULT_FAILURE = Object.freeze({ status: 502, code: "IMAGE_PROVIDER_FAILURE", message: "Aahana could not complete this image request. Please try again." });

function hasCloudflarePromptRejection(errors) {
  try {
    if (!Array.isArray(errors) || Object.getPrototypeOf(errors) !== Array.prototype) return false;
    const length = Object.getOwnPropertyDescriptor(errors, "length")?.value;
    if (!Number.isSafeInteger(length) || length < 0 || length > 100) return false;
    for (let index = 0; index < length; index += 1) {
      const entryDescriptor = Object.getOwnPropertyDescriptor(errors, String(index));
      if (!entryDescriptor || !Object.hasOwn(entryDescriptor, "value")) continue;
      const entry = entryDescriptor.value;
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const prototype = Object.getPrototypeOf(entry);
      if (prototype !== Object.prototype && prototype !== null) continue;
      const codeDescriptor = Object.getOwnPropertyDescriptor(entry, "code");
      if (!codeDescriptor || !Object.hasOwn(codeDescriptor, "value")) continue;
      const code = codeDescriptor.value;
      if (code === 3030 || code === "3030") return true;
    }
  } catch {
    // Provider diagnostics are untrusted data; malformed objects fail closed.
  }
  return false;
}

export function classifyCloudflareImageFailure(status, errors = [], operation = "generation") {
  const action = operation === "editing" ? "edit" : "generate";
  const actionNoun = operation === "editing" ? "editing" : "generation";

  // Providers may return several diagnostics; do not miss a prompt rejection
  // merely because a generic diagnostic appears first in the array.
  const hasPromptRejection = hasCloudflarePromptRejection(errors);
  if (hasPromptRejection) return { status: 400, code: "IMAGE_PROMPT_REJECTED", message: "The image service could not accept this prompt. Please revise the request and try again." };
  if (status === 401) return { status: 503, code: "IMAGE_PROVIDER_AUTH", message: `Image ${actionNoun} is temporarily unavailable because provider authentication needs attention.` };
  if (status === 403) return { status: 503, code: "IMAGE_PROVIDER_PERMISSION", message: `Image ${actionNoun} is not enabled for the connected provider account yet.` };
  if (status === 429) return { status: 429, code: "IMAGE_PROVIDER_RATE_LIMIT", message: `The image-${action} service has reached its current usage limit. Please try again later.` };
  if (status === 400) return { status: 400, code: "IMAGE_PROVIDER_INVALID_REQUEST", message: "The image service could not accept this request. Try a shorter or clearer description." };
  if (status >= 500) return { status: 503, code: "IMAGE_PROVIDER_UNAVAILABLE", message: `Image ${actionNoun} is temporarily unavailable. Please try again.` };
  return { ...DEFAULT_FAILURE };
}
