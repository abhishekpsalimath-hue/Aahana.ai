import test from "node:test";
import assert from "node:assert/strict";
import { resolveAuthCallbackPath } from "./auth-callback-path.mjs";

test("allows only the known same-origin password update destination", () => {
  assert.equal(resolveAuthCallbackPath("/update-password"), "/update-password");
  assert.equal(resolveAuthCallbackPath("/"), "/");
});

test("rejects absolute, protocol-relative and unexpected redirect destinations", () => {
  for (const value of [
    "https://evil.example",
    "//evil.example",
    "javascript:alert(1)",
    "/admin",
    "/update-password?next=https://evil.example",
    "/update-password#https://evil.example",
    "/update-password/../admin",
    "/%2f%2fevil.example",
    "/\\\\evil.example",
    " /update-password",
    "/update-password ",
    42,
    {},
    [" /update-password"],
    "",
    null,
    undefined,
  ]) {
    assert.equal(resolveAuthCallbackPath(value), "/");
  }
});
