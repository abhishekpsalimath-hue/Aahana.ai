import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("./20261204000100_aahana_autonomous_orchestration_v2.sql", import.meta.url),
  "utf8",
);

describe("Aahana orchestration v2 migration safety contract", () => {
  it("contains one complete CAS function and one grants block", () => {
    assert.equal((migration.match(/create or replace function public\\.aahana_compare_and_swap_agent_task_v2/g) || []).length, 1);
    assert.equal((migration.match(/grant execute on function public\\.aahana_compare_and_swap_agent_task_v2/g) || []).length, 1);
    assert.match(migration, /return jsonb_build_object\\('updated',v_updated,'record',v_record\\);\\s*end;\\s*\\$\\$;/);
    assert.doesNotMatch(migration, /then true\\s+v_updated := found/);
  });

  it("uses valid LIMIT-before-FOR-UPDATE SKIP LOCKED ordering", () => {
    assert.match(migration, /order by t\\.priority desc,t\\.scheduled_at asc,t\\.created_at asc\\s+limit 1 for update skip locked;/);
    assert.match(migration, /order by t\\.lease_expires_at\\s+limit p_limit for update skip locked/);
    assert.doesNotMatch(migration, /for update skip locked limit/);
  });

  it("fences running-task CAS writes with a valid, matching, unexpired lease", () => {
    assert.match(migration, /claimToken' ~\\* '\\^\\[0-9a-f\\]\\{8\\}-\\[0-9a-f\\]\\{4\\}-\\[0-9a-f\\]\\{4\\}-\\[0-9a-f\\]\\{4\\}-\\[0-9a-f\\]\\{12\\}\\$'/);
    assert.match(migration, /t\\.lease_token = \\(p_audit_event ->> 'claimToken'\\)::uuid/);
    assert.match(migration, /t\\.lease_expires_at > to_timestamp\\(\\(\\(p_audit_event ->> 'occurredAt'\\)::numeric\\) \\/ 1000\\)\\)/);
    assert.match(migration, /coalesce\\(p_audit_event,'\\{\\}'::jsonb\\) - 'claimToken'/);
  });

  it("keeps Student Mode read-only and RPC execution service-role-only", () => {
    assert.match(migration, /v_task ->> 'workstream' = 'student-mode' and v_task ->> 'actionScope' is distinct from 'read-only'/);
    assert.match(migration, /revoke all on function public\\.aahana_claim_agent_task_v2[\\s\\S]*?from public,anon,authenticated;/);
    assert.match(migration, /grant execute on function public\\.aahana_claim_agent_task_v2[\\s\\S]*?to service_role;/);
  });
});
