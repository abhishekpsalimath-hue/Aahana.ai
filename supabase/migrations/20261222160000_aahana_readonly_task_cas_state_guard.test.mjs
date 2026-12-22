import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("./20261222160000_aahana_readonly_task_cas_state_guard.sql", import.meta.url),
  "utf8",
);

describe("read-only orchestration CAS database guard", () => {
  it("preserves the deployed five-argument RPC signature", () => {
    assert.match(migration, /aahana_compare_and_swap_agent_task_v2\(\s*p_owner_user_id uuid,\s*p_task_id text,\s*p_expected_revision bigint,\s*p_next_record jsonb,\s*p_audit_event jsonb/s);
    assert.doesNotMatch(migration, /p_claim_token|p_now/);
  });
  it("requires a live running-row lease and rejects read-only CAS terminal states off-queue", () => {
    assert.match(migration, /when t\.status = 'running' then[\s\S]*?t\.lease_token = \(p_audit_event ->> 'claimToken'\)::uuid/);
    assert.match(migration, /when coalesce\(p_audit_event ->> 'claimToken'[\s\S]*?then\s+case[\s\S]*?when t\.lease_token = \(p_audit_event ->> 'claimToken'\)::uuid then[\s\S]*?else false[\s\S]*?end/);
    assert.match(migration, /when v_task ->> 'actionScope' = 'read-only'[\s\S]*?v_state in \('claimed','checkpointed','completed','failed'\) then false/);
    assert.match(migration, /t\.lease_expires_at > to_timestamp\(\(\(p_audit_event ->> 'occurredAt'\)::numeric\) \/ 1000\)/);
  });
  it("retains owner-reviewed draft-change completion and transactional audit append", () => {
    assert.match(migration, /v_task ->> 'actionScope' <> 'draft-change'[\s\S]*?ownerApproval,approved/);
    assert.match(migration, /security definer\s+set search_path = ''/);
    assert.match(migration, /insert into public\.aahana_agent_task_events/);
  });
});
