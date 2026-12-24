import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("./assistant-workspace.jsx", import.meta.url), "utf8");

test("Assistant workspace exposes Bii beside the existing Astronaut companion", () => {
  assert.match(workspace, /<AstronautCompanion[\s\S]*?<\/AstronautCompanion>/);
  assert.match(workspace, /<BiiCompanion compact onActivate=/);
});

test("Assistant workspace exposes Lingua in desktop and mobile navigation", () => {
  assert.match(workspace, /className="side-item muted" href="\/lingua"/);
  assert.match(workspace, /className="mobile-history-toggle" href="\/lingua"/);
});

test("Bii and Lingua additions do not remove Student Mode navigation", () => {
  assert.match(workspace, /href="\/learn">Student Mode/);
});
