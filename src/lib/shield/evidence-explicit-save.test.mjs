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
  assert.ok(source.includes("disabled={!assessmentId||savingEvidence"));
});


const evidenceRoute = await readFile(new URL("../../app/api/shield/evidence/route.js", import.meta.url), "utf8");

test("Shield evidence writes are authenticated, bounded, and restricted to the assessment owner", () => {
  assert.match(evidenceRoute, /await supabase\.auth\.getUser\(\)/);
  assert.match(evidenceRoute, /readBoundedJsonRequest\(request, 8192\)/);
  assert.match(evidenceRoute, /\.eq\("id", assessmentId\)\.eq\("user_id", user\.id\)/);
  assert.match(evidenceRoute, /if \(!assessment\) return NextResponse\.json\(\{ error: "Assessment not found\." \}, \{ status: 404 \}\)/);
});

test("Shield owner evidence writes cannot set independent-verification fields", () => {
  const writeStart = evidenceRoute.indexOf("upsert({");
  const writeEnd = evidenceRoute.indexOf("}, { onConflict:", writeStart);
  assert.ok(writeStart >= 0 && writeEnd > writeStart, "owner evidence upsert must exist");
  const writePayload = evidenceRoute.slice(writeStart, writeEnd);
  assert.match(writePayload, /evidence_classification: "self_attested"/);
  assert.match(writePayload, /verifier_id: null/);
  assert.match(writePayload, /verification_note: ""/);
  assert.doesNotMatch(writePayload, /independently_verified/);
});

test("reviewer reads rely on RLS while reviewer accounts cannot use the owner-only write path", () => {
  assert.match(evidenceRoute, /RLS permits the owner and explicitly authorized reviewers to read evidence/);
  assert.doesNotMatch(evidenceRoute, /\.eq\("reviewer_id", user\.id\)/);
  assert.match(evidenceRoute, /\.eq\("user_id", user\.id\)/);
});

test("verified evidence returns an explicit conflict before the owner upsert", () => {
  const lookup = evidenceRoute.indexOf('select("evidence_classification")');
  const locked = evidenceRoute.indexOf('existingReview?.evidence_classification === "independently_verified"');
  const conflict = evidenceRoute.indexOf('status: 409', locked);
  const upsert = evidenceRoute.indexOf('.upsert({', locked);
  assert.ok(lookup >= 0 && locked > lookup && conflict > locked && upsert > conflict);
  assert.match(evidenceRoute, /existingReviewError/);
  assert.match(evidenceRoute, /RLS remains the race-safe boundary/);
});

test("a concurrent verification race is translated from the RLS denial into a conflict", () => {
  assert.match(evidenceRoute, /error\?\.code === "42501"/);
  assert.match(evidenceRoute, /This evidence became locked while you were saving it/);
  assert.match(evidenceRoute, /status: 409/);
});
