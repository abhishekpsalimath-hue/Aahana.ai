const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const VERCEL_GATEWAY_ENDPOINT = "https://ai-gateway.vercel.sh/v1/chat/completions";

export function getAiProviderConfig(env = {}) {
  const provider = String(env.AAHANA_AI_PROVIDER || "groq").trim().toLowerCase();
  const isGroq = provider === "groq";
  const isGemini = provider === "gemini";
  const model = isGemini
    ? (env.AAHANA_GEMINI_MODEL || "gemini-4-hydrogen")
    : (env.AAHANA_MODEL || (isGroq ? "openai/gpt-oss-120b" : ""));
  const endpoint = isGroq
    ? GROQ_ENDPOINT
    : isGemini
      ? GEMINI_ENDPOINT
      : VERCEL_GATEWAY_ENDPOINT;

  return { provider, isGroq, isGemini, model, endpoint };
}
