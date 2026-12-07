/**
 * Run the owner-scoped conversation metadata update before saving a new message.
 * A failed update must stop the request so the user is not left with a message
 * attached to stale conversation metadata.
 */
export async function runConversationUpdate(update) {
  if (typeof update !== "function") {
    throw new TypeError("Conversation update must be a function.");
  }

  try {
    const result = await update();
    if (result?.error) return { ok: false, error: result.error };
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error };
  }
}
