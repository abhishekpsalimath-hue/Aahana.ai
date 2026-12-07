import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const [quotaMigration, verificationMigration] = await Promise.all([
  readFile(new URL("supabase/migrations/20261207000100_revoke_client_quota_release.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261207000200_lock_shield_verification_authority.sql", root), "utf8"),
]);

test("quota release helper cannot be invoked directly by browser roles", () => {
  assert.match(quotaMigration, /revoke execute on function public\.release_my_ai_request\(\) from public/i);
  assert.match(quotaMigration, /revoke execute on function public\.release_my_ai_request\(\) from anon, authenticated/i);
});

test("Shield verification serializes assessment, grant, and evidence authority in order", () => {
  const assessmentLock = verificationMigration.indexOf("from public.shield_assessments a");
  const assessmentForUpdate = verificationMigration.indexOf("for update;", assessmentLock);
  const grantLock = verificationMigration.indexOf("from public.shield_reviewer_authorizations g");
  const grantForUpdate = verificationMigration.indexOf("for update;", grantLock);
  const evidenceLock = verificationMigration.indexOf("from public.shield_evidence_reviews r", grantForUpdate);
  const evidenceForUpdate = verificationMigration.indexOf("for update;", evidenceLock);

  assert.ok(assessmentLock >= 0 && assessmentForUpdate > assessmentLock);
  assert.ok(grantLock > assessmentForUpdate && grantForUpdate > grantLock);
  assert.ok(evidenceLock > grantForUpdate && evidenceForUpdate > evidenceLock);
  assert.match(verificationMigration, /a\.status <> 'archived'/);
  assert.match(verificationMigration, /a\.authorization_expires_at >= current_date/);
  assert.match(verificationMigration, /g\.revoked_at is null/);
  assert.match(verificationMigration, /r\.assessment_id = v_assessment_id/);
});
