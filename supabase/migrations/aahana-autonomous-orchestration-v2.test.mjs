import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("./20261204000100_aahana_autonomous_orchestration_v2.sql", import.meta.url),
  "utf8",
);

describe("Aahana orchestration v2 migration safety contract", () => {
  it("contains one complete CAS function and one grants block", () => {
    assert.equal(migration.split("create or replace function public.aahana_compare_and_swap_agent_task_v2").length - 1, 1);
    assert.equal(migration.split("grant execute on function public.aahana_compare_and_swap_agent_task_v2").length - 1, 1);
    assert.equal(migration.split("return jsonb_build_object('updated',v_updated,'record',v_record);").length - 1, 1);
    assert.ok(migration.trimEnd().endsWith("to service_role;"));
  });

  it("keeps the draft-change approval predicate syntactically complete", () => {
    assert.ok(migration.includes(
      "and coalesce(v_task #>> '{ownerApproval,approvedAt}','') ~ '^[0-9]+$'\n      )\n    )\n    and case",
    ));
    assert.equal(migration.split("and case\n      when t.status <> 'running' then true").length - 1, 1);
    assert.ok(!migration.includes("~ '^[0-9]+    and case"));
  });

  it("only claims read-only work so draft changes cannot starve the worker", () => {
    assert.ok(migration.includes("and t.orchestration_record #>> '{task,actionScope}' = 'read-only'"));
    assert.ok(migration.includes('and t.scheduled_at <= p_now'));
    assert.ok(migration.includes("-- This worker executes only allowlisted read-only work; draft changes remain queued for owner review."));
  });

  it("uses LIMIT before FOR UPDATE SKIP LOCKED", () => {
    assert.ok(migration.includes("order by t.priority desc,t.scheduled_at asc,t.created_at asc\n  limit 1 for update skip locked;"));
    assert.ok(migration.includes("order by t.lease_expires_at\n    limit p_limit for update skip locked"));
    assert.ok(!migration.includes("for update skip locked limit"));
  });

  it("fences running-task CAS writes with a valid, matching, unexpired lease", () => {
    assert.ok(migration.includes("p_audit_event ->> 'claimToken' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'"));
    assert.ok(migration.includes("t.lease_token = (p_audit_event ->> 'claimToken')::uuid"));
    assert.ok(migration.includes("t.lease_expires_at > to_timestamp(((p_audit_event ->> 'occurredAt')::numeric) / 1000)"));
    assert.ok(migration.includes("coalesce(p_audit_event,'{}'::jsonb) - 'claimToken'"));
  });

  it("requires owner review evidence before draft-change completion at the database boundary", () => {
    assert.ok(migration.includes("t.orchestration_record #>> '{task,state}' = 'awaiting-owner-review'"));
    assert.ok(migration.includes("v_task #>> '{ownerApproval,approved}' = 'true'"));
    assert.ok(migration.includes("v_task #>> '{ownerApproval,approverId}' = p_owner_user_id::text"));
    assert.ok(migration.includes("v_task #>> '{ownerApproval,evidenceRef}'"));
    assert.ok(migration.includes("v_task #>> '{ownerApproval,approvedAt}'"));
  });

  it("keeps Student Mode read-only and RPC execution service-role-only", () => {
    assert.ok(migration.includes("v_task ->> 'workstream' in ('files-documents','multilingual-voice','assistance-experience','universe','sign-in-account','student-mode') and v_task ->> 'actionScope' is distinct from 'read-only'"));
    assert.ok(migration.includes("from public,anon,authenticated;"));
    assert.ok(migration.includes("to service_role;"));
  });

  it("uses canonical workstreams, limits claimable workstreams and rejects draft writes for read-only areas", () => {
    for (const id of ["files-documents","multilingual-voice","assistance-experience","universe","sign-in-account","student-mode"]) {
      assert.ok(migration.includes("'" + id + "'"));
    }
    assert.ok(migration.includes("v_task ->> 'workstream' in ('files-documents','multilingual-voice','assistance-experience','universe','sign-in-account','student-mode')"));
    assert.ok(migration.includes("p_workstream in (\n       'core-assistant','creative-intelligence','autonomous-agent','flow','shield'"));
    for (const legacy of ["graphicx","learning-videos","'games'"]) assert.ok(!migration.includes(legacy));
  });
});
