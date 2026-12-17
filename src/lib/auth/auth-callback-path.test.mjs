import test from "node:test";
import assert from "node:assert/strict";
import { resolveAuthCallbackPath, resolveAuthCallbackResult, AUTH_CALLBACK_FAILURE_PATH } from "./auth-callback-path.mjs";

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


test("fails closed when the callback code is missing or blank", () => {
  for (const code of [null, undefined, "", "   "]) {
    assert.equal(resolveAuthCallbackResult({ code, next: "/update-password" }), AUTH_CALLBACK_FAILURE_PATH);
  }
});

test("routes returned and thrown exchange failures to a safe generic recovery error", () => {
  assert.equal(resolveAuthCallbackResult({ code: "one-time-code", exchangeError: new Error("provider detail"), next: "/update-password" }), AUTH_CALLBACK_FAILURE_PATH);
  assert.equal(resolveAuthCallbackResult({ code: "one-time-code", exchangeError: new Error("callback_exchange_failed"), next: "/" }), AUTH_CALLBACK_FAILURE_PATH);
});

test("allows only the approved destination after a successful exchange", () => {
  assert.equal(resolveAuthCallbackResult({ code: "one-time-code", exchangeError: null, next: "/update-password" }), "/update-password");
  assert.equal(resolveAuthCallbackResult({ code: "one-time-code", exchangeError: null, next: "https://example.invalid" }), "/");
});
