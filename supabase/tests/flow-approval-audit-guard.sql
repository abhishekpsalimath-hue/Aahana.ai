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
\ir ../migrations/20261205210000_flow_approval_audit_rpc_only.sql

grant select, insert, update on public.flow_workflows to authenticated;
grant select, insert on public.flow_approval_events to authenticated;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');

insert into public.flow_workflows(
  id, user_id, workflow_key, name, definition, status, revision
) values (
  '10000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  'audit-guard-test',
  'Audit guard test',
  '{"id":"audit-guard-test","name":"Audit guard test","steps":[]}'::jsonb,
  'draft',
  1
);

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);

do $$
declare
  v_blocked boolean := false;
  v_result jsonb;
  v_count integer;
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

  v_result := public.flow_record_approval(
    '10000000-0000-4000-8000-000000000001',
    'approved',
    'Owner-approved through the audited procedure'
  );

  if v_result->>'workflowStatus' <> 'approved' then
    raise exception 'Approval RPC did not transition the workflow';
  end if;

  select count(*) into v_count
  from public.flow_approval_events
  where workflow_id = '10000000-0000-4000-8000-000000000001'
    and user_id = auth.uid()
    and decision = 'approved';

  if v_count <> 1 then
    raise exception 'Approval RPC did not persist exactly one owner-scoped event';
  end if;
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
      'approved',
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
select 'Flow approval audit guard: PASS' as result;
