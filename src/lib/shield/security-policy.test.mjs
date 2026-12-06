import test from "node:test";
import assert from "node:assert/strict";
import { evaluateShieldRequest, redactShieldSecrets } from "./security-policy.mjs";

const policy = { allowedMethods: ["GET", "POST"], authenticationRequired: true, maxBodyBytes: 4096 };
const request = {
  method: "POST", path: "/api/flow/runs", authenticated: true,
  origin: "https://aahana-ai.vercel.app", expectedOrigin: "https://aahana-ai.vercel.app",
  bodyBytes: 1024, rateLimitRemaining: 4,
};

test("allows a valid authenticated same-origin request with bounded body", () => {
  const result = evaluateShieldRequest({ request, policy });
  assert.equal(result.allowed, true);
  assert.equal(result.headers["Cache-Control"], "private, no-store");
  assert.equal(result.headers["X-Content-Type-Options"], "nosniff");
});

test("fails closed for missing policy, invalid paths, methods and authentication", () => {
  assert.throws(() => evaluateShieldRequest({ request }), /explicit Shield policy/);
  assert.equal(evaluateShieldRequest({ request: { ...request, path: "/api/../admin" }, policy }).reason, "invalid-path");
  assert.equal(evaluateShieldRequest({ request: { ...request, method: "DELETE" }, policy }).status, 405);
  assert.equal(evaluateShieldRequest({ request: { ...request, authenticated: false }, policy }).status, 401);
});

test("enforces origin checks on unsafe methods but permits safe same-site reads", () => {
  assert.equal(evaluateShieldRequest({ request: { ...request, origin: "https://evil.example" }, policy }).status, 403);
  const read = evaluateShieldRequest({ request: { ...request, method: "GET", origin: null }, policy });
  assert.equal(read.allowed, true);
});

test("enforces body size and rate-limit constraints", () => {
  assert.equal(evaluateShieldRequest({ request: { ...request, bodyBytes: 4097 }, policy }).status, 413);
  assert.equal(evaluateShieldRequest({ request: { ...request, rateLimitRemaining: 0 }, policy }).status, 429);
  assert.equal(evaluateShieldRequest({ request: { ...request, bodyBytes: -1 }, policy }).status, 400);
  assert.throws(() => evaluateShieldRequest({ request, policy: { ...policy, maxBodyBytes: 20 * 1024 * 1024 } }), /10 MiB/);
});

test("redacts bearer tokens, JWTs, common provider keys and named secrets", () => {
  const input = "Authorization: Bearer abcdefghijklmnop123456 api_key=sk_live_123456789012 password=hunter2 eyJabcdefghijklmnopqrstuv.abcdefghijklmnop.abcdefghijklmnop";
  const output = redactShieldSecrets(input);
  assert.equal(output.includes("abcdefghijklmnop123456"), false);
  assert.equal(output.includes("sk_live_123456789012"), false);
  assert.equal(output.includes("hunter2"), false);
  assert.equal(output.includes("eyJabcdefghijklmnopqrstuv"), false);
  assert.equal(output.includes("[REDACTED]"), true);
});

test("rejects non-text and oversized diagnostic payloads", () => {
  assert.throws(() => redactShieldSecrets({}), /must be text/);
  assert.throws(() => redactShieldSecrets("x".repeat(100_001)), /100 KB/);
});
