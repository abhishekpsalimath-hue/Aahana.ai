import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("./agent-workspace.jsx", import.meta.url), "utf8");

test("Agent workspace renders the shared Bii companion using the task-state resolver", () => {
  assert.match(workspace, /import BiiCompanion from ["']@\/components\/bii\/bii-companion["']/);
  assert.match(workspace, /resolveAgentBiiPresentation\(records, \{ busy, serviceUnavailable \}\)/);
  assert.match(workspace, /state=\{biiPresentation\.state\}/);
  assert.match(workspace, /label=\{biiPresentation\.label\}/);
});

test("Bii activation refreshes the existing queue without creating or approving tasks", () => {
  assert.match(workspace, /onActivate=\{loadTasks\}/);
  assert.doesNotMatch(workspace, /onActivate=\{(?:createTask|decide)\}/);
});
