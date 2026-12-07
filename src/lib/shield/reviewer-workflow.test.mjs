import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const [readScope, revokeLock, reviewerRoute, assessmentRoute, evidenceRoute, verifyRoute, panel] = await Promise.all([
  read("supabase/migrations/20261205203525_shield_authorized_reviewer_read_scope.sql"),
  read("supabase/migrations/20261205203636_shield_verification_revocation_lock.sql"),
  read("src/app/api/shield/reviewers/route.js"),
  read("src/app/api/shield/assessments/route.js"),
  read("src/app/api/shield/evidence/route.js"),
  read("src/app/api/shield/verify/route.js"),
  read("src/app/shield/reviewer-panel.jsx"),
]);

test("reviewers receive read-only access only through an active, unexpired assessment grant", () => {
  assert.match(readScope, /g\.reviewer_id\s*=\s*\(select auth\.uid\(\)\)/);
  assert.match(readScope, /g\.revoked_at\s+is\s+null/);
  assert.match(readScope, /authorization_expires_at\s+is\s+null/);
  assert.match(readScope, /for select to authenticated/i);
  assert.doesNotMatch(readScope, /for\s+(?:all|insert|update|delete)\s+to authenticated/i);
});

test("verification serializes with concurrent revocation", () => {
  assert.match(revokeLock, /for update of r, g/i);
  assert.match(revokeLock, /g\.revoked_at\s+is\s+null/);
  assert.match(revokeLock, /insert into public\.shield_verification_events/i);
});

test("reviewer APIs scope assignments to the authenticated account and use the verification RPC", () => {
  assert.match(reviewerRoute, /owner_id\.eq\.\$\{user\.id\},reviewer_id\.eq\.\$\{user\.id\}/);
  assert.match(assessmentRoute, /\.eq\("reviewer_id", user\.id\)/);
  assert.match(assessmentRoute, /reviewerAssignments/);
  assert.match(evidenceRoute, /RLS permits the owner and explicitly authorized reviewers/);
  assert.match(verifyRoute, /record_shield_independent_verification/);
});

test("reviewer workspace supports grants, revocation, and evidence verification", () => {
  assert.match(panel, /Authorize reviewer/);
  assert.match(panel, /method: "DELETE"/);
  assert.match(panel, /Record independent verification/);
  assert.match(panel, /Your reviewer assignments/);
});
