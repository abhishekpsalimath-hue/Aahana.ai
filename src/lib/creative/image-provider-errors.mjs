const DEFAULT_FAILURE = Object.freeze({ status: 502, code: "IMAGE_PROVIDER_FAILURE", message: "Aahana could not generate that image. Please try again." });

export function classifyCloudflareImageFailure(status, errors = []) {
  const providerCode = Number(Array.isArray(errors) ? errors[0]?.code : NaN);
  if (providerCode === 3030) return { status: 400, code: "IMAGE_PROMPT_REJECTED", message: "The image service could not accept this prompt. Please revise the request and try again." };
  if (status === 402) return { status: 402, code: "IMAGE_PROVIDER_BILLING", message: "Image generation is temporarily unavailable because the connected image provider has insufficient billing credits. No image was generated. Please try again after the provider balance is restored." };
  if (status === 401) return { status: 503, code: "IMAGE_PROVIDER_AUTH", message: "Image generation is temporarily unavailable because provider authentication needs attention." };
  if (status === 403) return { status: 503, code: "IMAGE_PROVIDER_PERMISSION", message: "Image generation is not enabled for the connected provider account yet." };
  if (status === 429) return { status: 429, code: "IMAGE_PROVIDER_RATE_LIMIT", message: "The image-generation service has reached its current usage limit. Please try again later." };
  if (status === 400) return { status: 400, code: "IMAGE_PROVIDER_INVALID_REQUEST", message: "The image service could not accept this request. Try a shorter or clearer description." };
  if (status >= 500 || status === 0) return { status: 503, code: "IMAGE_PROVIDER_UNAVAILABLE", message: "Image generation is temporarily unavailable. Please try again." };
  return { ...DEFAULT_FAILURE };
}
