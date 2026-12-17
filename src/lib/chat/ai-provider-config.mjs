const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const VERCEL_GATEWAY_ENDPOINT = "https://ai-gateway.vercel.sh/v1/chat/completions";
const SUPPORTED_PROVIDERS = new Set(["groq", "gemini", "vercel"]);

export function getAiProviderConfig(env = {}) {
  const configuredProvider = env.AAHANA_AI_PROVIDER;
  const provider = configuredProvider == null
    ? "groq"
    : String(configuredProvider).trim().toLowerCase();
  const isValid = SUPPORTED_PROVIDERS.has(provider);
  const isGroq = provider === "groq";
  const isGemini = provider === "gemini";
  const model = !isValid
    ? ""
    : isGemini
      ? (env.AAHANA_GEMINI_MODEL || "gemini-3.8-flash")
      : (env.AAHANA_MODEL || (isGroq ? "openai/gpt-oss-120b" : ""));
  const endpoint = !isValid
    ? null
    : isGroq
      ? GROQ_ENDPOINT
      : isGemini
        ? GEMINI_ENDPOINT
        : VERCEL_GATEWAY_ENDPOINT;

  return { provider, isValid, isGroq, isGemini, model, endpoint };
}
export function getAiProviderAuthHeaders(providerConfig, apiKey) {
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    throw new TypeError("A non-empty provider API key is required.");
  }
  return {
    // Google's OpenAI-compatible /v1beta/openai endpoint requires Bearer auth.
    // The x-goog-api-key header is for native Gemini REST endpoints.
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}
