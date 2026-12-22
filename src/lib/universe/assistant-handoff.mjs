export const MAX_UNIVERSE_HANDOFF_LENGTH = 8000;

export function buildUniverseAssistantHref(value) {
  if (typeof value !== "string") return null;
  const prompt = value.trim();
  if (!prompt || prompt.length > MAX_UNIVERSE_HANDOFF_LENGTH) return null;
  return "/?universePrompt=" + encodeURIComponent(prompt);
}

export function readUniverseAssistantPrompt(search) {
  if (typeof search !== "string") return null;
  let value;
  try {
    value = new URLSearchParams(search).get("universePrompt");
  } catch {
    return null;
  }
  if (typeof value !== "string") return null;
  const prompt = value.trim();
  return prompt && prompt.length <= MAX_UNIVERSE_HANDOFF_LENGTH ? prompt : null;
}
