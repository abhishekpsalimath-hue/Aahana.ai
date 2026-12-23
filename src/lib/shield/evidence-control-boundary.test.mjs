import test from "node:test";
import assert from "node:assert/strict";
import { SECURITY_CONTROLS } from "./security-controls.mjs";
import { isKnownSecurityControlId } from "./evidence-control-boundary.mjs";

test("accepts every registered Shield control ID", () => {
  for (const control of SECURITY_CONTROLS) {
    assert.equal(isKnownSecurityControlId(control.id), true, control.id);
  }
});

test("rejects arbitrary, malformed, case-shifted and non-string control IDs", () => {
  for (const value of [
    "unknown-control",
    "mfa-admin",
    "MFA",
    " mfa",
    "",
    null,
    undefined,
    1,
    {},
    ["mfa"],
  ]) {
    assert.equal(isKnownSecurityControlId(value), false);
  }
});
