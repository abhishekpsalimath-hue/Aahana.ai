import test from "node:test";
import assert from "node:assert/strict";
import { privateNoStoreHeaders } from "./private-response-headers.mjs";

test("marks private response data as non-cacheable", () => {
  const headers = privateNoStoreHeaders({ "Content-Type": "application/json" });
  assert.equal(headers.get("Cache-Control"), "private, no-store, max-age=0");
  assert.equal(headers.get("Pragma"), "no-cache");
  assert.equal(headers.get("Content-Type"), "application/json");
});

test("overrides weaker cache directives while preserving unrelated headers", () => {
  const headers = privateNoStoreHeaders({
    "Cache-Control": "public, max-age=3600",
    "X-Request-Id": "opaque-request-id",
  });
  assert.equal(headers.get("Cache-Control"), "private, no-store, max-age=0");
  assert.equal(headers.get("X-Request-Id"), "opaque-request-id");
});
