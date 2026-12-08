export function resolveAuthSubmissionError(mode, error) {
  if (!error || typeof error !== "object") return null;

  const rateLimited = error.status === 429 || error.code === "over_email_send_rate_limit";
  if (rateLimited && mode === "signup") {
    return Object.freeze({
      message: "A confirmation email was requested recently. Please wait for the countdown, then try again. Check your inbox and spam folder first.",
      canResendConfirmation: false,
      cooldownSeconds: 60,
    });
  }

  if (mode === "signin") {
    if (rateLimited) {
      return Object.freeze({
        message: "Too many sign-in attempts. Please wait a moment before trying again.",
        canResendConfirmation: false,
        cooldownSeconds: 0,
      });
    }

    const message = typeof error.message === "string" ? error.message.toLowerCase() : "";
    if (message.includes("invalid login credentials")) {
      return Object.freeze({
        message: "Email or password is incorrect. Check both and try again.",
        canResendConfirmation: false,
        cooldownSeconds: 0,
      });
    }
    if (message.includes("email not confirmed")) {
      return Object.freeze({
        message: "Your email still needs confirmation. You can request a fresh link below.",
        canResendConfirmation: true,
        cooldownSeconds: 0,
      });
    }
    return Object.freeze({
      message: "We couldn't sign you in. Please try again. If the problem continues, contact support.",
      canResendConfirmation: false,
      cooldownSeconds: 0,
    });
  }

  return Object.freeze({
    message: "We couldn't create your account. Please try again.",
    canResendConfirmation: false,
    cooldownSeconds: 0,
  });
}
