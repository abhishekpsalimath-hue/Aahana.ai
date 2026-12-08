import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("../../app/assistant-workspace.jsx", import.meta.url), "utf8");
const companion = await readFile(new URL("../../app/astronaut-companion.jsx", import.meta.url), "utf8");

test("Assistant exposes one Share feedback entry point", () => {
  const entries = workspace.match(/Share feedback/g) || [];
  assert.equal(entries.length, 1, "keep the floating feedback launcher and remove the duplicate sidebar action");
  assert.match(workspace, /className="feedback-launcher"/);
  assert.doesNotMatch(workspace, /side-item muted[^\n]*Share feedback/);
});

test("astronaut companion has no caption line above the artwork", () => {
  assert.doesNotMatch(companion, /astronaut-speech/);
  assert.match(companion, /className=\{`astronaut-character gesture-\$\{gesture\}`\}/);
  assert.match(companion, /className="astronaut-panel"/);
});
