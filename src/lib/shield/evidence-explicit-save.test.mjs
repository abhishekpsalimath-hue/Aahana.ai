import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../app/shield/shield-workspace.jsx", import.meta.url), "utf8");

test("editing Shield evidence is local until the owner explicitly saves", () => {
  const updateStart = source.indexOf("function updateReview(");
  const saveStart = source.indexOf("async function saveEvidenceReview()");
  assert.ok(updateStart >= 0 && saveStart > updateStart, "review editing and explicit save handlers must exist");
  const updateHandler = source.slice(updateStart, saveStart);
  assert.match(updateHandler, /setReviews\(result\.reviews\)/);
  assert.match(updateHandler, /setDirtyEvidenceIds/);
  assert.doesNotMatch(updateHandler, /fetch\(/, "typing must not issue a database request");
});

test("explicit save persists the active assessment and preserves dirty state on failure", () => {
  const saveStart = source.indexOf("async function saveEvidenceReview()");
  const loadStart = source.indexOf("async function loadAssessment(", saveStart);
  assert.ok(saveStart >= 0 && loadStart > saveStart, "explicit save handler must exist");
  const saveHandler = source.slice(saveStart, loadStart);
  assert.match(saveHandler, /fetch\("\/api\/shield\/evidence"/);
  assert.match(saveHandler, /setDirtyEvidenceIds\(current=>current\.filter\(id=>id!==active\.id\)\)/);
  assert.match(saveHandler, /catch\(error\)/);
  assert.match(saveHandler, /finally\s*\{\s*setSavingEvidence\(false\);\s*\}/);
});

test("independently verified evidence remains locked and save button requires a dirty saved assessment", () => {
  assert.match(source, /activeReview\.classification==="independently_verified"/);
  assert.match(source, /!assessmentId\|\|!dirtyEvidenceIds\.includes\(active\.id\)/);
  assert.match(source, /unsaved edits remain local until explicitly saved/);
  assert.match(source, /disabled=\\{!assessmentId\\|\\|savingEvidence/);
});
