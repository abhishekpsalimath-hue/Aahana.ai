import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routeUrl = new URL("../../app/api/chat/route.js", import.meta.url);
const routeSource = await readFile(routeUrl, "utf8");

test("chat provider generation is not cancelled with the browser request", () => {
  assert.match(routeSource, /signal:\s*AbortSignal\.timeout\(45000\)/);
  assert.doesNotMatch(routeSource, /request\.signal/);
  assert.match(routeSource, /signal:\s*AbortSignal\.timeout\(10000\)/);
});

test("a disconnected client stops receiving deltas without cancelling persistence", () => {
  assert.match(routeSource, /if\s*\(!clientCancelled\)\s*controller\.enqueue/);
  assert.match(routeSource, /persist:\s*async\s*\(\)\s*=>\s*\{/);
  assert.match(routeSource, /if\s*\(!clientCancelled\)\s*\{[\s\S]*?controller\.close\(\)/);
  const cancelHandler = routeSource.match(/cancel\(\)\s*\{([\s\S]*?)\n\s*\},\n\s*\}\);/);
  assert.ok(cancelHandler, "stream cancellation handler should exist");
  assert.match(cancelHandler[1], /clientCancelled\s*=\s*true/);
  assert.doesNotMatch(cancelHandler[1], /reader\.cancel/);
});

test("a completed answer reports persistence failure instead of appearing saved", async () => {
  const workspaceSource = await readFile(new URL("../../app/assistant-workspace.jsx", import.meta.url), "utf8");
  assert.match(routeSource, /persistenceFailed\s*=\s*true/);
  assert.match(routeSource, /\[\[AAHANA_PERSISTENCE_FAILED\]\]/);
  assert.match(workspaceSource, /persistenceMarker/);
  assert.match(workspaceSource, /if\s*\(persistenceFailed\)\s*\{/);
  assert.match(workspaceSource, /setError\("Aahana generated the response, but saving it failed/);
  assert.match(workspaceSource, /setImageFile\(null\)/);
  const failureBranch = workspaceSource.match(/if\s*\(persistenceFailed\)\s*\{([\s\S]*?)\n\s*\}/);
  assert.ok(failureBranch, "persistence failure branch should exist");
  assert.doesNotMatch(failureBranch[1], /setHistory\(\[\]\)/);
});
