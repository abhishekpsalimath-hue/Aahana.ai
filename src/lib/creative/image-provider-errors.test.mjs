import test from "node:test";
import assert from "node:assert/strict";
import { classifyCloudflareImageFailure } from "./image-provider-errors.mjs";

test("classifies Cloudflare prompt safety rejection without exposing provider text", () => {
  const result = classifyCloudflareImageFailure(400, [{ code: 3030, message: "private provider detail" }]);
  assert.equal(result.status, 400);
  assert.equal(result.code, "IMAGE_PROMPT_REJECTED");
  assert.doesNotMatch(result.message, /private provider detail/);
});

test("maps authentication and permission failures to safe service errors", () => {
  assert.equal(classifyCloudflareImageFailure(401).code, "IMAGE_PROVIDER_AUTH");
  assert.equal(classifyCloudflareImageFailure(403).code, "IMAGE_PROVIDER_PERMISSION");
  assert.equal(classifyCloudflareImageFailure(401).status, 503);
});

test("preserves rate-limit and transient failure semantics", () => {
  assert.equal(classifyCloudflareImageFailure(429).status, 429);
  assert.equal(classifyCloudflareImageFailure(503).status, 503);
  assert.equal(classifyCloudflareImageFailure(503).code, "IMAGE_PROVIDER_UNAVAILABLE");
});

test("uses a generic failure for unknown provider responses", () => {
  const result = classifyCloudflareImageFailure(418, [{ message: "sensitive" }]);
  assert.equal(result.status, 502);
  assert.doesNotMatch(result.message, /sensitive/);
});

test("finds prompt rejection after an earlier generic provider diagnostic", () => {
  const result = classifyCloudflareImageFailure(400, [
    { code: 1000, message: "generic provider detail" },
    { code: "3030", message: "private prompt detail" },
  ]);
  assert.equal(result.status, 400);
  assert.equal(result.code, "IMAGE_PROMPT_REJECTED");
  assert.doesNotMatch(result.message, /generic provider detail|private prompt detail/);
});

test("keeps unknown provider statuses fail-closed", () => {
  const result = classifyCloudflareImageFailure(418, [{ message: "private provider detail" }]);
  assert.equal(result.status, 502);
  assert.equal(result.code, "IMAGE_PROVIDER_FAILURE");
  assert.doesNotMatch(result.message, /private provider detail/);
});
