-- Disposable PostgreSQL integration test for the candidate AI quota and
-- Shield reviewer security migrations. The caller wraps this file in a
-- disposable database; all schema, roles, and data are rolled back.
begin;

do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then execute 'create role anon nologin'; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then execute 'create role service_role nologin'; end if;
end;
$roles$;

create schema if not exists auth;
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.shield_assessments (
  id uuid primary key,
  user_id uuid not null,
  status text not null,
  authorization_expires_at date
);
create table public.shield_evidence_reviews (
  id uuid primary key,
  assessment_id uuid not null,
  user_id uuid not null,
  control_id text not null,
  review_status text not null,
  evidence_reference text,
  evidence_classification text not null default 'self_attested',
  verifier_id uuid,
  verification_note text,
  updated_at timestamptz not null default now()
);
create table public.shield_reviewer_authorizations (
  id uuid primary key,
  assessment_id uuid not null,
  owner_id uuid not null,
  reviewer_id uuid not null,
  authorization_note text not null,
  authorized_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table public.shield_verification_events (
  id uuid primary key default (md5(random()::text || clock_timestamp()::text)::uuid),
  assessment_id uuid not null,
  evidence_review_id uuid not null,
  owner_id uuid not null,
  verifier_id uuid not null,
  action text not null,
  evidence_snapshot jsonb not null,
  verification_note text not null
);

create or replace function public.release_my_ai_request()
returns integer
language sql
security definer
as $$ select 1 $$;
grant execute on function public.release_my_ai_request() to anon, authenticated;

\i supabase/migrations/20261206001000_revoke_unscoped_ai_quota_release.sql
\i supabase/migrations/20261206001100_shield_verification_assessment_lock.sql

do $quota$
begin
  if has_function_privilege('anon', 'public.release_my_ai_request()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.release_my_ai_request()', 'EXECUTE') then
    raise exception 'client roles can still execute the unscoped AI quota release RPC';
  end if;
end;
$quota$;

insert into public.shield_assessments(id,user_id,status,authorization_expires_at)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','active',current_date + 1);
insert into public.shield_evidence_reviews(id,assessment_id,user_id,control_id,review_status,evidence_reference)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','control-1','reviewed','private://evidence/1');
insert into public.shield_reviewer_authorizations(id,assessment_id,owner_id,reviewer_id,authorization_note)
values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','dddddddd-dddd-4ddd-8ddd-dddddddddddd','Independent verification test');

set local request.jwt.claim.sub = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
select public.record_shield_independent_verification(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'Evidence reviewed independently in the disposable integration fixture.'
);

do $shield$
declare
  v_review public.shield_evidence_reviews%rowtype;
  v_event_count integer;
begin
  select * into v_review from public.shield_evidence_reviews
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  if v_review.evidence_classification <> 'independently_verified'
     or v_review.verifier_id <> 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
     or v_review.verification_note is null then
    raise exception 'independent verification did not update the evidence review correctly';
  end if;
  select count(*) into v_event_count from public.shield_verification_events
  where evidence_review_id = v_review.id and verifier_id = v_review.verifier_id;
  if v_event_count <> 1 then raise exception 'verification audit event was not recorded exactly once'; end if;
end;
$shield$;

-- An archived assessment must fail closed even when a reviewer grant exists.
reset request.jwt.claim.sub;
update public.shield_assessments set status = 'archived'
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local request.jwt.claim.sub = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
do $archived$
begin
  begin
    perform public.record_shield_independent_verification(
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'This must not be accepted after archive.'
    );
    raise exception 'archived assessment unexpectedly accepted verification';
  exception when insufficient_privilege then
    null;
  end;
end;
$archived$;

rollback;
