import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

test("evidence POST rejects unknown control IDs before any database read or write", async () => {
  const route = await readFile(new URL("../../app/api/shield/evidence/route.js", import.meta.url), "utf8");
  const post = route.slice(route.indexOf("export async function POST"));
  const allowlistCheck = post.indexOf("!isKnownSecurityControlId(controlId)");
  const firstDatabaseOperation = post.indexOf('supabase.from("shield_assessments")');

  assert.ok(allowlistCheck >= 0, "POST must enforce the canonical control allowlist");
  assert.ok(firstDatabaseOperation > allowlistCheck, "the allowlist must run before database access");
  assert.equal(post.slice(0, allowlistCheck).includes("supabase.from("), false);
});
