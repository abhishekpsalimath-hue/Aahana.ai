import test from "node:test";
import assert from "node:assert/strict";
import { createSandboxLifecycle } from "./sandbox-lifecycle.mjs";

test("stops an attached sandbox once when the request is cancelled", async () => {
  const controller = new AbortController();
  let stops = 0;
  const lifecycle = createSandboxLifecycle(controller.signal);
  await lifecycle.attach({ async stop() { stops += 1; } });
  controller.abort();
  await lifecycle.cleanup();
  await lifecycle.cleanup();
  assert.equal(stops, 1);
  assert.throws(() => lifecycle.throwIfAborted(), { code: "ABORTED" });
});

test("stops a sandbox attached after cancellation", async () => {
  const controller = new AbortController();
  let stops = 0;
  const lifecycle = createSandboxLifecycle(controller.signal);
  controller.abort();
  await lifecycle.attach({ async stop() { stops += 1; } });
  await lifecycle.cleanup();
  assert.equal(stops, 1);
});

test("does not stop a sandbox on successful completion", async () => {
  const controller = new AbortController();
  let stops = 0;
  const lifecycle = createSandboxLifecycle(controller.signal);
  await lifecycle.attach({ async stop() { stops += 1; } });
  lifecycle.throwIfAborted();
  await lifecycle.cleanup();
  assert.equal(stops, 1);
});
