-- Disposable PostgreSQL regression test for Flow approval audit integrity.
-- Run from repository root with:
-- psql -v ON_ERROR_STOP=1 -d aahana_ci -f supabase/tests/flow-approval-audit-guard.sql

create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

\ir ../migrations/20261205195430_flow_shield_persistent_audit_v1.sql
\ir ../migrations/20261205202416_flow_approval_audit_rpc_only.sql
\ir ../migrations/20261205202420_flow_shield_child_owner_policies.sql
\ir ../migrations/20261211090000_flow_block_owner_self_approval_v1.sql
\ir flow-block-owner-self-approval-v1.sql

grant select, insert, update on public.flow_workflows to authenticated;
grant select, insert on public.flow_approval_events to authenticated;
grant select, insert on public.flow_execution_runs to authenticated;
grant select, insert on public.shield_assessments to authenticated;
grant select, insert, update on public.shield_evidence_reviews to authenticated;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');

insert into public.flow_workflows(
  id, user_id, workflow_key, name, definition, status, revision
) values
  ('10000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000001',
   'audit-guard-test', 'Audit guard test',
   '{"id":"audit-guard-test","name":"Audit guard test","steps":[]}'::jsonb, 'draft', 1),
  ('10000000-0000-4000-8000-000000000002',
   '00000000-0000-4000-8000-000000000002',
   'other-owner-workflow', 'Other owner workflow',
   '{"id":"other-owner-workflow","name":"Other owner workflow","steps":[]}'::jsonb, 'draft', 1),
  ('10000000-0000-4000-8000-000000000003',
   '00000000-0000-4000-8000-000000000001',
   'archived-workflow', 'Archived workflow',
   '{"id":"archived-workflow","name":"Archived workflow","steps":[]}'::jsonb, 'archived', 1);

insert into public.shield_assessments(
  id, user_id, title, scope, authorization_note, authorization_expires_at
) values
  ('20000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000001', 'Owner one assessment', '{}'::jsonb, 'Owner one', current_date + 7),
  ('20000000-0000-4000-8000-000000000002',
   '00000000-0000-4000-8000-000000000002', 'Owner two assessment', '{}'::jsonb, 'Owner two', current_date + 7);

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);

do $$
declare
  v_blocked boolean := false;
  v_result jsonb;
  v_count integer;
  v_blocked_child boolean := false;
  v_submit_blocked boolean := false;
  v_approval_blocked boolean := false;
  v_workflow_status text;
  v_archived_submit_blocked boolean := false;
begin
  begin
    insert into public.flow_approval_events(
      workflow_id, user_id, decision, note, definition_revision
    ) values (
      '10000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      'approved',
      'forged direct client insert',
      1
    );
  exception when insufficient_privilege then
    v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'Direct authenticated approval-event insertion was not blocked';
  end if;

  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000001',
      'approved',
      'Owner self-approval must be blocked'
    );
  exception when insufficient_privilege then
    v_approval_blocked := true;
  end;
  if not v_approval_blocked then
    raise exception 'Workflow owner was allowed to approve their own workflow';
  end if;

  select status into v_workflow_status
  from public.flow_workflows
  where id = '10000000-0000-4000-8000-000000000001';
  if v_workflow_status <> 'draft' then
    raise exception 'Blocked self-approval changed the workflow state';
  end if;

  select count(*) into v_count
  from public.flow_approval_events
  where workflow_id = '10000000-0000-4000-8000-000000000001'
    and user_id = auth.uid()
    and decision = 'approved';
  if v_count <> 0 then
    raise exception 'Blocked self-approval wrote an approval event';
  end if;

  v_result := public.flow_record_approval(
    '10000000-0000-4000-8000-000000000001',
    'submitted',
    'Owner submits workflow for independent review'
  );
  if v_result->>'workflowStatus' <> 'pending_approval' then
    raise exception 'Workflow submission did not enter pending_approval';
  end if;

  v_result := public.flow_record_approval(
    '10000000-0000-4000-8000-000000000001',
    'rejected',
    'Owner rejection remains available'
  );
  if v_result->>'workflowStatus' <> 'rejected' then
    raise exception 'Owner rejection did not transition workflow';
  end if;

  v_result := public.flow_record_approval(
    '10000000-0000-4000-8000-000000000001',
    'submitted',
    'Resubmission after rejection is allowed'
  );
  if v_result->>'workflowStatus' <> 'pending_approval' then
    raise exception 'Rejected workflow could not be resubmitted';
  end if;

  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000003',
      'submitted',
      'submission of archived workflow must be rejected'
    );
  exception when invalid_parameter_value then
    v_archived_submit_blocked := true;
  end;
  if not v_archived_submit_blocked then
    raise exception 'An archived workflow was allowed to be submitted';
  end if;

  begin
    insert into public.flow_execution_runs(
      workflow_id, user_id, workflow_revision, execution_mode, status
    ) values (
      '10000000-0000-4000-8000-000000000002',
      auth.uid(), 1, 'dry_run', 'succeeded'
    );
  exception when insufficient_privilege then
    v_blocked_child := true;
  end;
  if not v_blocked_child then
    raise exception 'A user inserted a dry run against another owner workflow';
  end if;

  v_blocked_child := false;
  begin
    insert into public.shield_evidence_reviews(
      assessment_id, user_id, control_id, review_status, evidence_classification
    ) values (
      '20000000-0000-4000-8000-000000000002',
      auth.uid(), 'mfa', 'evidence_present', 'self_attested'
    );
  exception when insufficient_privilege then
    v_blocked_child := true;
  end;
  if not v_blocked_child then
    raise exception 'A user inserted evidence against another owner assessment';
  end if;

  insert into public.flow_execution_runs(
    workflow_id, user_id, workflow_revision, execution_mode, status
  ) values (
    '10000000-0000-4000-8000-000000000001',
    auth.uid(), 1, 'dry_run', 'succeeded'
  );
  insert into public.shield_evidence_reviews(
    assessment_id, user_id, control_id, review_status, evidence_classification
  ) values (
    '20000000-0000-4000-8000-000000000001',
    auth.uid(), 'mfa', 'evidence_present', 'self_attested'
  );
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);

do $$
declare
  v_blocked boolean := false;
  v_count integer;
begin
  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000001',
      'submitted',
      'cross-owner attempt'
    );
  exception when no_data_found then
    v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'A different user was able to approve another owner workflow';
  end if;

  select count(*) into v_count
  from public.flow_approval_events
  where workflow_id = '10000000-0000-4000-8000-000000000001';

  if v_count <> 0 then
    raise exception 'Approval history leaked across owners';
  end if;
end;
$$;

reset role;

-- Anonymous callers must not execute the owner-scoped approval RPC.
set role anon;
do $anon_test$
declare
  v_blocked boolean := false;
begin
  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000001',
      'approved',
      'anonymous approval attempt'
    );
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'Anonymous caller executed flow_record_approval';
  end if;
end;
$anon_test$;
reset role;

select 'Flow approval audit guard: PASS' as result;
