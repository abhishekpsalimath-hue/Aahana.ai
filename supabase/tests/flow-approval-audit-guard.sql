-- Disposable PostgreSQL regression test for Flow approval audit integrity and Shield reviewer boundaries.
-- Run from repository root with:
-- psql -v ON_ERROR_STOP=1 -d aahana_ci -f supabase/tests/flow-approval-audit-guard.sql

create role anon nologin;
create role authenticated nologin;
-- Supabase migrations grant narrowly scoped functions to this platform role.
create role service_role nologin;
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
\ir ../migrations/20261205203203_shield_independent_reviewer_authorization.sql
\ir ../migrations/20261205203310_shield_verification_parent_owner_guard.sql
\ir ../migrations/20261205203525_shield_authorized_reviewer_read_scope.sql
\ir ../migrations/20261205203636_shield_verification_revocation_lock.sql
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
  v_self_authorization_blocked boolean := false;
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

  begin
    perform public.authorize_shield_reviewer(
      '20000000-0000-4000-8000-000000000001', auth.uid(),
      'Attempt to authorize the assessment owner as reviewer'
    );
  exception when invalid_parameter_value then v_self_authorization_blocked := true;
  end;
  if not v_self_authorization_blocked then raise exception 'Shield allowed an owner to authorize themselves as reviewer'; end if;

  insert into public.flow_execution_runs(workflow_id, user_id, workflow_revision, execution_mode, status)
  values ('10000000-0000-4000-8000-000000000001', auth.uid(), 1, 'dry_run', 'succeeded');
  insert into public.shield_evidence_reviews(assessment_id, user_id, control_id, review_status, evidence_classification)
  values ('20000000-0000-4000-8000-000000000001', auth.uid(), 'mfa', 'evidence_present', 'self_attested');
end;
$$;

-- Owner one explicitly authorizes owner two as a read-only independent reviewer.
select public.authorize_shield_reviewer(
  '20000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  'Independent reviewer authorization for isolated regression test'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);

do $$
declare
  v_review_id uuid;
  v_event_id uuid;
  v_blocked boolean := false;
  v_count integer;
  v_rows integer;
begin
  select id into v_review_id from public.shield_evidence_reviews
  where assessment_id = '20000000-0000-4000-8000-000000000001' and control_id = 'mfa';
  if v_review_id is null then raise exception 'Shield owner evidence fixture was not created'; end if;

  select count(*) into v_count from public.shield_evidence_reviews where id = v_review_id;
  if v_count <> 1 then raise exception 'Authorized reviewer could not read the assigned evidence'; end if;

  update public.shield_evidence_reviews set evidence_reference = 'reviewer-forged-write'
  where id = v_review_id;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'Shield reviewer received write access to owner evidence'; end if;

  v_event_id := public.record_shield_independent_verification(
    v_review_id, 'Reviewed evidence under explicit owner authorization'
  );
  if v_event_id is null then raise exception 'Independent reviewer verification did not create an audit event'; end if;

  select count(*) into v_count from public.shield_verification_events
  where id = v_event_id
    and owner_id = '00000000-0000-4000-8000-000000000001'
    and verifier_id = auth.uid();
  if v_count <> 1 then raise exception 'Shield verification audit event has incorrect owner or verifier'; end if;

  select count(*) into v_count from public.shield_evidence_reviews
  where id = v_review_id and evidence_classification = 'independently_verified'
    and verifier_id = auth.uid();
  if v_count <> 1 then raise exception 'Shield evidence was not locked as independently verified'; end if;

  begin
    perform public.authorize_shield_reviewer(
      '20000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      'Cross-owner reviewer authorization attempt'
    );
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'A reviewer authorized a grant on an assessment they do not own'; end if;
end;
$$;

-- Owner one revokes reviewer access. A subsequent verification attempt must fail.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
select public.revoke_shield_reviewer(
  '20000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', false);

do $$
declare
  v_review_id uuid;
  v_blocked boolean := false;
  v_count integer;
begin
  select id into v_review_id from public.shield_evidence_reviews
  where assessment_id = '20000000-0000-4000-8000-000000000001' and control_id = 'mfa';

  begin
    perform public.record_shield_independent_verification(
      v_review_id, 'Verification attempt after reviewer access was revoked'
    );
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'Revoked Shield reviewer was still able to verify evidence'; end if;

  select count(*) into v_count from public.shield_evidence_reviews where id = v_review_id;
  if v_count <> 0 then raise exception 'Revoked Shield reviewer retained evidence read access'; end if;
end;
$$;

reset role;
select 'Flow and Shield security regression: PASS' as result;
