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

test("uses editing-specific copy for image-edit provider failures", () => {
  const auth = classifyCloudflareImageFailure(401, [], "editing");
  assert.equal(auth.code, "IMAGE_PROVIDER_AUTH");
  assert.match(auth.message, /Image editing/);
  assert.doesNotMatch(auth.message, /generation/);

  const rateLimit = classifyCloudflareImageFailure(429, [], "editing");
  assert.equal(rateLimit.status, 429);
  assert.match(rateLimit.message, /image-edit service/);
  assert.doesNotMatch(rateLimit.message, /image-generate service/);

  const unavailable = classifyCloudflareImageFailure(503, [], "editing");
  assert.match(unavailable.message, /Image editing/);
  assert.doesNotMatch(unavailable.message, /Image generation/);
});

test("ignores accessor-backed and inherited provider diagnostics without invoking getters", () => {
  let invoked = false;
  const accessorEntry = {};
  Object.defineProperty(accessorEntry, "code", { enumerable: true, get() { invoked = true; return 3030; } });
  const inheritedEntry = Object.create({ code: 3030 });
  assert.equal(classifyCloudflareImageFailure(400, [accessorEntry]).code, "IMAGE_PROVIDER_INVALID_REQUEST");
  assert.equal(classifyCloudflareImageFailure(400, [inheritedEntry]).code, "IMAGE_PROVIDER_INVALID_REQUEST");
  assert.equal(invoked, false);
});

test("fails closed for hostile diagnostic proxies and oversized diagnostic arrays", () => {
  const hostile = new Proxy([], { get() { throw new Error("provider proxy trap"); }, getOwnPropertyDescriptor() { throw new Error("provider descriptor trap"); } });
  assert.equal(classifyCloudflareImageFailure(400, hostile).code, "IMAGE_PROVIDER_INVALID_REQUEST");
  assert.equal(classifyCloudflareImageFailure(400, new Array(101).fill({ code: 3030 })).code, "IMAGE_PROVIDER_INVALID_REQUEST");
});
