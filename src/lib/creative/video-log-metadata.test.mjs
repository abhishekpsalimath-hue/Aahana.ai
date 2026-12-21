import test from "node:test";
import assert from "node:assert/strict";
import { safeVideoProviderLogState, safeVideoErrorName } from "./video-log-metadata.mjs";

test("keeps known lifecycle states as bounded diagnostic labels", () => {
  assert.equal(safeVideoProviderLogState("COMPLETED"), "completed");
  assert.equal(safeVideoProviderLogState("processing"), "processing");
});

test("does not expose provider-controlled diagnostic strings", () => {
  assert.equal(safeVideoProviderLogState("user prompt: private text"), "other");
  assert.equal(safeVideoProviderLogState("account=secret-token"), "other");
  assert.equal(safeVideoProviderLogState(null), "unknown");
});

test("keeps only known exception names in server diagnostics", () => {
  assert.equal(safeVideoErrorName("AbortError"), "AbortError");
  assert.equal(safeVideoErrorName("TimeoutError"), "TimeoutError");
  assert.equal(safeVideoErrorName("private prompt content"), "OtherError");
  assert.equal(safeVideoErrorName("token=secret"), "OtherError");
  assert.equal(safeVideoErrorName(null), "OtherError");
});
