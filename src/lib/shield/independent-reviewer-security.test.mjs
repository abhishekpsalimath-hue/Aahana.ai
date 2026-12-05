import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../../../supabase/migrations/20261206000200_shield_independent_reviewer_authorization.sql", import.meta.url);
const migration = await readFile(migrationUrl, "utf8");
const ownershipGuard = await readFile(new URL("../../../supabase/migrations/20261206000300_shield_verification_parent_owner_guard.sql", import.meta.url), "utf8");
const consolidatedPolicies = await readFile(new URL("../../../supabase/migrations/20261206000700_shield_consolidated_read_policies.sql", import.meta.url), "utf8");

test("reviewer grants are owner-authorized, scoped, and revocable", () => {
  assert.match(migration, /p_reviewer_id\s*=\s*v_owner_id/);
  assert.match(migration, /a\.user_id\s*=\s*v_owner_id/);
  assert.match(migration, /authorization_expires_at\s+is\s+null\s+or\s+a\.authorization_expires_at\s+>=\s+current_date/i);
  assert.match(migration, /create or replace function public\.revoke_shield_reviewer/);
  assert.match(migration, /revoked_at\s*=\s*now\(\)/);
});

test("independent verification requires a live grant and rejects self-verification", () => {
  assert.match(migration, /g\.reviewer_id\s*=\s*v_reviewer_id/);
  assert.match(ownershipGuard, /r\.user_id\s*=\s*a\.user_id/);
  assert.match(migration, /g\.revoked_at\s+is\s+null/);
  assert.match(migration, /v_review\.user_id\s*=\s*v_reviewer_id/);
  assert.match(migration, /evidence_classification\s*=\s*'independently_verified'/);
  assert.match(migration, /verifier_id\s*=\s*v_reviewer_id/);
});

test("verification history is append-only for authenticated clients", () => {
  assert.match(migration, /create table if not exists public\.shield_verification_events/);
  assert.match(migration, /revoke insert, update, delete, truncate, references, trigger\s+on public\.shield_verification_events from anon, authenticated/i);
  assert.match(migration, /create policy "Owners and verifiers read Shield verification history"/);
  assert.match(migration, /insert into public\.shield_verification_events/);
});

test("Shield owners retain verified evidence visibility without duplicate SELECT policies", () => {
  assert.match(consolidatedPolicies, /Owners and authorized reviewers read Shield assessments/);
  assert.match(consolidatedPolicies, /Owners and authorized reviewers read Shield evidence/);
  assert.match(consolidatedPolicies, /evidence_classification <> 'independently_verified'/);
  assert.match(consolidatedPolicies, /Owners insert self-attested Shield evidence/);
  assert.match(consolidatedPolicies, /Owners update self-attested Shield evidence/);
  assert.match(consolidatedPolicies, /Owners delete self-attested Shield evidence/);
  assert.doesNotMatch(consolidatedPolicies, /create policy "Authorized reviewers read Shield evidence"/);
});
