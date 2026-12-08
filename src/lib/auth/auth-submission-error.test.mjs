import test from "node:test";
import assert from "node:assert/strict";
import { resolveAuthSubmissionError } from "./auth-submission-error.mjs";

test("maps invalid credentials to a safe sign-in message", () => {
  const result = resolveAuthSubmissionError("signin", { message: "Invalid login credentials" });
  assert.equal(result.message, "Email or password is incorrect. Check both and try again.");
  assert.equal(result.canResendConfirmation, false);
});

test("allows confirmation resend only for an unconfirmed sign-in email", () => {
  const result = resolveAuthSubmissionError("signin", { message: "Email not confirmed" });
  assert.equal(result.canResendConfirmation, true);
  assert.match(result.message, /request a fresh link/);
});

test("applies a cooldown for signup email rate limits", () => {
  for (const error of [{ status: 429 }, { code: "over_email_send_rate_limit" }]) {
    const result = resolveAuthSubmissionError("signup", error);
    assert.equal(result.cooldownSeconds, 60);
    assert.equal(result.canResendConfirmation, false);
  }
});

test("does not expose provider error details for unexpected failures", () => {
  const result = resolveAuthSubmissionError("signin", { message: "internal database host secret" });
  assert.equal(result.message, "We couldn't sign you in. Please try again. If the problem continues, contact support.");
  assert.doesNotMatch(result.message, /database|secret/i);
});

test("uses a non-enumerating safe message for signup failures", () => {
  const result = resolveAuthSubmissionError("signup", { message: "provider detail" });
  assert.equal(result.message, "We couldn't create your account. Please try again.");
  assert.equal(result.canResendConfirmation, false);
});

test("returns null when there is no authentication error", () => {
  assert.equal(resolveAuthSubmissionError("signin", null), null);
});
