/**
 * Return a generic, non-enumerating confirmation-resend response.
 * Every attempted resend receives a client-side cooldown; Supabase remains
 * the authoritative server-side email rate limiter.
 */
export function resolveConfirmationResendResult(error) {
  const rateLimited = error?.status === 429 || error?.code === "over_email_send_rate_limit";
  if (!error) {
    return Object.freeze({
      message: "If this address has a pending confirmation, a fresh link is on its way. Check your inbox and spam folder.",
      cooldownSeconds: 60,
      canResendConfirmation: false,
    });
  }

  return Object.freeze({
    message: rateLimited
      ? "Please wait 60 seconds before requesting another email. Check your inbox and spam folder first."
      : "We couldn't send a new link right now. Please try again in a moment.",
    cooldownSeconds: 60,
    canResendConfirmation: true,
  });
}
