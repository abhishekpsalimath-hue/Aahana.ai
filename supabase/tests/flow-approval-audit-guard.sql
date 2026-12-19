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
\ir ../migrations/20261219190000_flow_require_independent_approval.sql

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
  v_archived_submit_blocked boolean := false;
  v_definition text;
begin
  v_definition := pg_get_functiondef('public.flow_record_approval(uuid,text,text)'::regprocedure);
  if position('Independent reviewer approval is required' in v_definition) = 0 then
    raise exception 'Flow approval RPC is missing the independent-reviewer guard';
  end if;
  if has_function_privilege('anon', 'public.flow_record_approval(uuid,text,text)', 'EXECUTE') then
    raise exception 'Anonymous callers must not execute the Flow approval RPC';
  end if;
  if not has_function_privilege('authenticated', 'public.flow_record_approval(uuid,text,text)', 'EXECUTE') then
    raise exception 'Authenticated owners must retain access to submit/reject/revoke their own workflow';
  end if;

  begin
    insert into public.flow_approval_events(
      workflow_id, user_id, decision, note, definition_revision
    ) values (
      '10000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      'approved', 'forged direct client insert', 1
    );
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Direct authenticated approval-event insertion was not blocked'; end if;

  v_blocked := false;
  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000001', 'approved',
      'Owner self-approval attempt'
    );
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'Workflow owner was able to approve their own workflow'; end if;

  select count(*) into v_count from public.flow_approval_events
  where workflow_id = '10000000-0000-4000-8000-000000000001'
    and user_id = auth.uid() and decision = 'approved';
  if v_count <> 0 then raise exception 'Blocked owner approval wrote an approval event'; end if;

  v_result := public.flow_record_approval(
    '10000000-0000-4000-8000-000000000001', 'submitted',
    'Owner submitted workflow for independent review'
  );
  if v_result->>'workflowStatus' <> 'pending_approval' then
    raise exception 'Workflow submission did not transition to pending_approval';
  end if;

  select count(*) into v_count from public.flow_approval_events
  where workflow_id = '10000000-0000-4000-8000-000000000001'
    and user_id = auth.uid() and decision = 'submitted';
  if v_count <> 1 then raise exception 'Workflow submission did not persist exactly one owner-scoped event'; end if;

  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000001', 'submitted',
      'duplicate submission while pending'
    );
  exception when invalid_parameter_value then v_submit_blocked := true;
  end;
  if not v_submit_blocked then raise exception 'A pending workflow was allowed to be submitted again'; end if;

  begin
    perform public.flow_record_approval(
      '10000000-0000-4000-8000-000000000003', 'submitted',
      'submission of archived workflow'
    );
  exception when invalid_parameter_value then v_archived_submit_blocked := true;
  end;
  if not v_archived_submit_blocked then raise exception 'An archived workflow was allowed to be submitted'; end if;

  begin
    insert into public.flow_execution_runs(workflow_id, user_id, workflow_revision, execution_mode, status)
    values ('10000000-0000-4000-8000-000000000002', auth.uid(), 1, 'dry_run', 'succeeded');
  exception when insufficient_privilege then v_blocked_child := true;
  end;
  if not v_blocked_child then raise exception 'A user inserted a dry run against another owner workflow'; end if;

  v_blocked_child := false;
  begin
    insert into public.shield_evidence_reviews(assessment_id, user_id, control_id, review_status, evidence_classification)
    values ('20000000-0000-4000-8000-000000000002', auth.uid(), 'mfa', 'evidence_present', 'self_attested');
  exception when insufficient_privilege then v_blocked_child := true;
  end;
  if not v_blocked_child then raise exception 'A user inserted evidence against another owner assessment'; end if;

  insert into public.flow_execution_runs(workflow_id, user_id, workflow_revision, execution_mode, status)
  values ('10000000-0000-4000-8000-000000000001', auth.uid(), 1, 'dry_run', 'succeeded');
  insert into public.shield_evidence_reviews(assessment_id, user_id, control_id, review_status, evidence_classification)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'mfa', 'evidence_present', 'self_attested');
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
      '10000000-0000-4000-8000-000000000001', 'submitted',
      'cross-owner submission attempt'
    );
  exception when no_data_found then v_blocked := true;
  end;
  if not v_blocked then raise exception 'A different user was able to submit another owner workflow'; end if;

  select count(*) into v_count from public.flow_approval_events
  where workflow_id = '10000000-0000-4000-8000-000000000001';
  if v_count <> 0 then raise exception 'Approval history leaked across owners'; end if;
end;
$$;

reset role;
select 'Flow approval audit guard: PASS' as result;
