import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("./assistant-workspace.jsx", import.meta.url), "utf8");

test("Assistant workspace exposes Bii beside the existing Astronaut companion", () => {
  assert.match(workspace, /<AstronautCompanion variant="assistant"/);
  assert.match(workspace, /<BiiCompanion compact state=\{listening \? "listening" : busy \? "thinking" : imageGenerating \|\| videoGenerating \|\| imageUpscaling \? "creating" : buildBusy \? "executing" : "idle"\} onActivate=/);
});

test("Bii integration preserves Student Mode navigation", () => {
  assert.ok(workspace.includes('href="/learn">Student Mode'));
  assert.ok(!workspace.includes('href="/lingua"'));
});
