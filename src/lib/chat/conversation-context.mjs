import { takeLastWithinUtf16Limit } from "./safe-text-boundaries.mjs";

export const MAX_CONTEXT_MESSAGES = 20;
export const MAX_CONTEXT_CHARACTERS = 24000;

/**
 * Convert newest-first persisted history into chronological model context.
 * The character budget is filled newest-first, so older messages are the
 * first to be dropped and an oversized newest message keeps its tail.
 */
export function buildConversationContext(history, {
  maxCharacters = MAX_CONTEXT_CHARACTERS,
  imageMessageId = null,
  prompt = "",
  imageDataUrl = "",
} = {}) {
  if (!Array.isArray(history) || !Number.isFinite(maxCharacters) || maxCharacters <= 0) return [];

  const context = [];
  let contextCharacters = 0;
  for (const item of history.slice(0, MAX_CONTEXT_MESSAGES)) {
    if (contextCharacters >= maxCharacters) break;
    const content = takeLastWithinUtf16Limit(
      String(item?.content || ""),
      Math.max(0, maxCharacters - contextCharacters),
    );
    if (!content) continue;

    const isCurrentImageMessage = Boolean(imageDataUrl && item.id === imageMessageId);
    context.push({
      role: item.role,
      content: isCurrentImageMessage
        ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: imageDataUrl } }]
        : content,
    });
    contextCharacters += content.length;
  }
  return context.reverse();
}
