import test from "node:test";
import assert from "node:assert/strict";
import { getAssistantUpstreamFailure } from "./assistant-upstream-failure.mjs";

test("classifies an upstream timeout with an actionable retry message", () => {
  const error = new Error("provider secret and request payload must not escape");
  error.name = "TimeoutError";
  assert.deepEqual(getAssistantUpstreamFailure(error), {
    error: "Aahana's AI service took too long to respond. Please retry.",
    code: "AI_UPSTREAM_TIMEOUT",
    status: 504,
  });
});

test("maps ordinary connection failures to a safe retry response", () => {
  const error = new TypeError("socket error containing private upstream details");
  assert.deepEqual(getAssistantUpstreamFailure(error), {
    error: "Aahana could not connect to the AI service. Please try again.",
    code: "AI_UPSTREAM_CONNECTION_FAILED",
    status: 502,
  });
});

test("never exposes an upstream exception message", () => {
  const error = new Error("Bearer secret-token");
  error.name = "TimeoutError";
  const result = getAssistantUpstreamFailure(error);
  assert.equal(JSON.stringify(result).includes("secret-token"), false);
});

test("malformed error objects safely use the connection fallback", () => {
  const error = Object.defineProperty({}, "name", {
    get() { throw new Error("must not escape"); },
  });
  assert.equal(getAssistantUpstreamFailure(error).code, "AI_UPSTREAM_CONNECTION_FAILED");
});
