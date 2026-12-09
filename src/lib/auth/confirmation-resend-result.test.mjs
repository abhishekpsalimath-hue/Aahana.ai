import test from "node:test";
import assert from "node:assert/strict";
import { resolveConfirmationResendResult } from "./confirmation-resend-result.mjs";

test("successful resend uses a generic non-enumerating confirmation message", () => {
  const result = resolveConfirmationResendResult(null);
  assert.match(result.message, /^If this address has a pending confirmation/);
  assert.equal(result.cooldownSeconds, 60);
  assert.equal(result.canResendConfirmation, false);
});

test("provider rate limits use a fixed cooldown and do not expose provider details", () => {
  for (const error of [{ status: 429 }, { code: "over_email_send_rate_limit" }]) {
    const result = resolveConfirmationResendResult(error);
    assert.equal(result.cooldownSeconds, 60);
    assert.equal(result.canResendConfirmation, true);
    assert.match(result.message, /wait 60 seconds/);
  }
});

test("unexpected provider errors remain generic and still throttle resend attempts", () => {
  const result = resolveConfirmationResendResult({ message: "private SMTP host or account detail" });
  assert.equal(result.cooldownSeconds, 60);
  assert.equal(result.canResendConfirmation, true);
  assert.doesNotMatch(result.message, /SMTP|private|account detail/i);
});

test("feedback objects are immutable", () => {
  assert.equal(Object.isFrozen(resolveConfirmationResendResult(null)), true);
  assert.equal(Object.isFrozen(resolveConfirmationResendResult({ status: 429 })), true);
});
