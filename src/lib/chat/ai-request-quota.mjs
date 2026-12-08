export const DAILY_AI_REQUEST_LIMIT = 10;

const UNAVAILABLE = Object.freeze({
  ok: false,
  status: 503,
  code: "AI_QUOTA_CHECK_UNAVAILABLE",
  error: "Aahana could not verify your daily request allowance. Please try again shortly.",
});

/**
 * Reserve one authenticated India-day AI request using the existing
 * SECURITY DEFINER RPC. The limit is fixed server-side at 10; callers cannot
 * raise it or supply another user's identity.
 */
export async function reserveDailyAiRequest(supabase) {
  if (!supabase || typeof supabase.rpc !== "function") return { ...UNAVAILABLE };
  try {
    const { data, error } = await supabase.rpc("reserve_my_ai_request", {
      p_daily_limit: DAILY_AI_REQUEST_LIMIT,
    });
    if (error) return { ...UNAVAILABLE };
    const quota = Array.isArray(data) ? data[0] : data;
    if (!quota || typeof quota.allowed !== "boolean") return { ...UNAVAILABLE };
    if (!quota.allowed) {
      return {
        ok: false,
        status: 429,
        code: "DAILY_AI_LIMIT_REACHED",
        error: "You have reached today's free AI request limit. Please try again tomorrow.",
        requestsUsed: quota.requests_used,
        requestsLimit: quota.requests_limit,
      };
    }
    return {
      ok: true,
      requestsUsed: quota.requests_used,
      requestsLimit: quota.requests_limit,
    };
  } catch {
    return { ...UNAVAILABLE };
  }
}
