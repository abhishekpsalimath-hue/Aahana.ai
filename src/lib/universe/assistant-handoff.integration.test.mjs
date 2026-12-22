import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lab = readFileSync(new URL("../../app/universe-lab/universe-lab.jsx", import.meta.url), "utf8");
const workspace = readFileSync(new URL("../../app/assistant-workspace.jsx", import.meta.url), "utf8");

test("Universe discovery, creation and comparison actions hand off to the Assistant without provider calls", () => {
  assert.match(lab, /const openAssistantWithPrompt = \(value, setStatus\)/);
  assert.match(lab, /window\.location\.assign\(href\)/);
  assert.match(lab, /onClick=\{copyCompanionPrompt\}/);
  assert.match(lab, /onClick=\{copyCreationBrief\}/);
  assert.match(lab, /onClick=\{copyComparisonBrief\}/);
  assert.doesNotMatch(lab, /fetch\s*\(/);
});

test("Assistant receives the prepared prompt but does not auto-submit it", () => {
  assert.match(workspace, /readUniverseAssistantPrompt\(window\.location\.search\)/);
  assert.match(workspace, /setPrompt\(handoffPrompt\)/);
  const handoffStart = workspace.indexOf("const handoffPrompt = readUniverseAssistantPrompt");
  assert.notEqual(handoffStart, -1);
  const handoffEnd = workspace.indexOf("}, []);", handoffStart);
  assert.notEqual(handoffEnd, -1);
  const handoffEffect = workspace.slice(handoffStart, handoffEnd);
  assert.doesNotMatch(handoffEffect, /requestSubmit|fetch\s*\(/);
});
